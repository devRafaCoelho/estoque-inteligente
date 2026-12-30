// Ensaia o fluxo com um SQS emulado: falha, DLQ, redrive e entrega.
// Uso: docker compose --profile aws up -d sqs && pnpm --filter @estoque/infra rehearse
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  CreateQueueCommand,
  DeleteQueueCommand,
  GetQueueAttributesCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';
import { dispatch } from '../functions/dispatch.js';
import { enqueueAll, poll, redrive } from '../functions/queue.js';
import { createJobsApi } from '../functions/shared.js';
import { work } from '../functions/work.js';
import { MAX_RECEIVES } from '../lib/settings.js';

const sqs = new SQSClient({
  region: 'us-east-1',
  endpoint: process.env.SQS_ENDPOINT ?? 'http://127.0.0.1:9324',
  credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
});

async function create(name: string, Attributes: Record<string, string> = {}) {
  const { QueueUrl = '' } = await sqs.send(
    new CreateQueueCommand({ QueueName: `${name}-${Date.now()}`, Attributes }),
  );
  return QueueUrl;
}
const attributes = async (QueueUrl: string) =>
  (
    await sqs.send(
      new GetQueueAttributesCommand({ QueueUrl, AttributeNames: ['All'] }),
    )
  ).Attributes ?? {};
const size = async (url: string) =>
  Number((await attributes(url)).ApproximateNumberOfMessages);

// Com API_URL, o ensaio usa uma API local de verdade.
const users = [randomUUID(), randomUUID()];
const delivered = new Set<string>();
let broken = true;
const fake = createServer((req, res) => {
  const path = req.url ?? '';
  const reply = (status: number, body: object) => {
    res.statusCode = status;
    res.end(JSON.stringify(body));
  };
  if (path === '/health') return reply(200, {});
  if (path.endsWith('stock-monitor'))
    return reply(200, { users: 2, failed: 0 });
  if (path.endsWith('/recipients')) return reply(200, { userIds: users });
  const id = path.split('/').pop() ?? '';
  if (broken && id === users[1]) return reply(500, {});
  delivered.add(id);
  reply(200, { sent: true, count: 1 });
});
await new Promise<void>((r) => fake.listen(0, '127.0.0.1', r));
const real = process.env.API_URL;
const api = createJobsApi({
  baseUrl: real ?? `http://127.0.0.1:${(fake.address() as AddressInfo).port}`,
  secret: async () => process.env.INTERNAL_JOBS_SECRET ?? 'local',
});
// Na API real, a falha é simulada do lado do worker.
const flaky = {
  ...api,
  run: (job: string) =>
    real && broken ? Promise.reject(new Error('falha simulada')) : api.run(job),
};

const dlq = await create('dlq');
const queue = await create('digest', {
  RedrivePolicy: JSON.stringify({
    deadLetterTargetArn: (await attributes(dlq)).QueueArn,
    maxReceiveCount: MAX_RECEIVES,
  }),
});
const log = (event: string, fields = {}) =>
  console.log(event, JSON.stringify(fields));
const drain = async () => {
  while (await poll(sqs, queue, (e) => work(e, { api: flaky, log })));
};

try {
  const { enqueued } = await dispatch(
    {},
    { api, log, enqueue: (m) => enqueueAll(sqs, queue, m) },
  );
  assert.ok(enqueued > 0, 'Nenhum destinatário.');
  await drain();
  const dead = real ? enqueued : 1;
  assert.equal(await size(dlq), dead);
  console.log(`DLQ com ${dead} mensagem(ns).`);

  broken = false;
  assert.deepEqual(await redrive(sqs, dlq, queue), { moved: dead, invalid: 0 });
  await drain();
  assert.equal((await size(queue)) + (await size(dlq)), 0);
  if (!real) assert.equal(delivered.size, 2);
  console.log('Ensaio concluído: falha, DLQ, redrive e entrega.');
} finally {
  for (const QueueUrl of [queue, dlq])
    await sqs.send(new DeleteQueueCommand({ QueueUrl }));
  fake.closeAllConnections();
  fake.close();
}
