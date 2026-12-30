import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { stockOutEvent } from '../../../test/event-fixtures.js';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import { EventConsumers } from './event-consumers.js';
import { Outbox } from './outbox.js';
import { MAX_ATTEMPTS, OutboxDispatcher } from './outbox-dispatcher.js';
import { OutboxWorker } from './outbox-worker.js';

describe('outbox', () => {
  let db: TestDb;
  let userId: string;
  let outbox: Outbox;
  let consumers: EventConsumers;
  let dispatcher: OutboxDispatcher;
  const logs: object[] = [];
  const logger = {
    info: (f: object) => void logs.push(f),
    warn: (f: object) => void logs.push(f),
  };

  const publish = () => db.tx.run(() => outbox.add(stockOutEvent(userId)));
  const row = (id: string) =>
    db.prisma.outboxEvent.findUniqueOrThrow({ where: { id } });
  const release = () =>
    db.prisma.$executeRaw`UPDATE outbox_events SET available_at = now()`;
  const consume = (name: string, handle: () => Promise<void>) =>
    consumers.register({ name, types: ['StockOutConfirmed'], handle });

  beforeAll(async () => {
    db = await createTestDb();
    userId = (await db.createUser()).id;
  });
  afterAll(() => db.close());
  beforeEach(async () => {
    await db.prisma.outboxEvent.deleteMany();
    logs.length = 0;
    outbox = new Outbox(db.tx);
    consumers = new EventConsumers();
    dispatcher = new OutboxDispatcher(db.tx, consumers, logger);
  });

  it('follows the outcome of the transaction [CA-01]', async () => {
    const committed = vi.fn();
    outbox.onCommitted(committed);
    await expect(outbox.add(stockOutEvent(userId))).rejects.toThrow();
    await expect(
      db.tx.run(async () => {
        await outbox.add(stockOutEvent(userId));
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    expect(await db.prisma.outboxEvent.count()).toBe(0);
    expect(committed).not.toHaveBeenCalled();

    await db.tx.run(async () => {
      await outbox.add(stockOutEvent(userId));
      await outbox.add(stockOutEvent(userId));
      expect(committed).not.toHaveBeenCalled();
    });
    expect(committed).toHaveBeenCalledOnce();
  });

  it('retries only the failing consumer [CA-06, CA-12]', async () => {
    const good = vi.fn(async () => {});
    const flaky = vi
      .fn<() => Promise<void>>(async () => {})
      .mockImplementationOnce(async () => {
        await db.tx.client.user.update({
          where: { id: userId },
          data: { firstName: 'X' },
        });
        throw new Error('falhou Segredo');
      });
    consume('flaky', flaky);
    consume('good', good);
    const id = await publish();

    expect(await dispatcher.drain()).toBe(1);
    expect(await row(id)).toMatchObject({
      processedAt: null,
      attempts: 1,
      lastError: 'flaky: Error',
    });
    expect(
      (await db.prisma.user.findUniqueOrThrow({ where: { id: userId } }))
        .firstName,
    ).toBe('Ana');
    expect(await dispatcher.nextDelay()).toBeGreaterThan(0);
    expect(JSON.stringify(logs)).toContain(id);
    expect(JSON.stringify(logs)).not.toContain('Segredo');

    await release();
    await dispatcher.drain();
    expect((await row(id)).processedAt).not.toBeNull();
    expect(good).toHaveBeenCalledTimes(1);
    expect(flaky).toHaveBeenCalledTimes(2);
    expect(await dispatcher.nextDelay()).toBeNull();
  });

  it('gives up after the last attempt [CA-07]', async () => {
    consume('broken', async () => {
      throw new Error('no');
    });
    const id = await publish();
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      await release();
      await dispatcher.drain();
    }
    expect(await row(id)).toMatchObject({ attempts: MAX_ATTEMPTS });
    expect((await row(id)).failedAt).not.toBeNull();
    await release();
    expect(await dispatcher.drain()).toBe(0);
  });

  it('resumes an abandoned delivery without repeating effects [CA-08]', async () => {
    const done = vi.fn(async () => {});
    const pending = vi.fn(async () => {});
    consume('done', done);
    consume('pending', pending);
    const id = await publish();
    // Estado deixado por um processo que caiu no meio da entrega.
    await db.prisma.outboxEvent.update({
      where: { id },
      data: { attempts: 1, availableAt: new Date(Date.now() + 500) },
    });
    await db.prisma.processedEvent.create({
      data: { eventId: id, consumer: 'done' },
    });

    const worker = new OutboxWorker(dispatcher, logger);
    worker.start();
    await vi.waitFor(
      async () => expect((await row(id)).processedAt).not.toBeNull(),
      {
        timeout: 10_000,
      },
    );
    await worker.stop();
    expect(done).not.toHaveBeenCalled();
    expect(pending).toHaveBeenCalledOnce();
  });

  it('applies each effect once with concurrent dispatchers [CA-09]', async () => {
    const handle = vi.fn(async () => {});
    consume('only', handle);
    for (let i = 0; i < 10; i++) await publish();
    const other = new OutboxDispatcher(db.tx, consumers, logger);
    const counts = await Promise.all([dispatcher.drain(), other.drain()]);
    expect(counts[0] + counts[1]).toBe(10);
    expect(handle).toHaveBeenCalledTimes(10);

    // Mesmo com a reserva perdida, o registro de consumo protege o efeito.
    await db.prisma.outboxEvent.updateMany({ data: { processedAt: null } });
    await release();
    await dispatcher.drain();
    expect(handle).toHaveBeenCalledTimes(10);
  });

  it('removes old and deleted-account events [CA-11]', async () => {
    const old = await publish();
    const recent = await publish();
    await dispatcher.drain();
    const pending = await publish();
    await db.prisma
      .$executeRaw`UPDATE outbox_events SET processed_at = now() - interval '31 days' WHERE id = ${old}::uuid`;
    await dispatcher.cleanup(true);
    const ids = async () =>
      (await db.prisma.outboxEvent.findMany()).map((e) => e.id).sort();
    expect(await ids()).toEqual([recent, pending].sort());
    await outbox.deleteProcessed(userId);
    expect(await ids()).toEqual([pending]);
  });
});
