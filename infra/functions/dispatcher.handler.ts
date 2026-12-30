import { SQSClient } from '@aws-sdk/client-sqs';
import { ssmSecret } from './aws.js';
import { dispatch } from './dispatch.js';
import { enqueueAll } from './queue.js';
import { createJobsApi, log, requireEnv } from './shared.js';

const sqs = new SQSClient({});
const api = createJobsApi({
  baseUrl: requireEnv('API_URL'),
  secret: ssmSecret(),
});

export const handler = (event: { scheduledAt?: string }) =>
  dispatch(event, {
    api,
    log,
    enqueue: (messages) => enqueueAll(sqs, requireEnv('QUEUE_URL'), messages),
  });
