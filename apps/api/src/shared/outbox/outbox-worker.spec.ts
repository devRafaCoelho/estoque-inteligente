import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OutboxWorker } from './outbox-worker.js';

describe('OutboxWorker', () => {
  let delay: number | null;
  const dispatcher = {
    drain: vi.fn(async () => 0),
    nextDelay: vi.fn(async () => delay),
  };
  const logger = { info: vi.fn(), warn: vi.fn() };
  let worker: OutboxWorker;
  const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    delay = null;
    worker = new OutboxWorker(dispatcher, logger);
  });
  afterEach(async () => {
    await worker.stop();
    vi.useRealTimers();
  });

  it('runs on start and on wake, and stays idle otherwise [CA-08, CA-10]', async () => {
    worker.wake();
    await tick();
    expect(dispatcher.drain).not.toHaveBeenCalled();
    worker.start();
    await tick();
    expect(dispatcher.drain).toHaveBeenCalledTimes(1);
    expect(worker.scheduled).toBe(false);
    await tick(3_600_000);
    expect(dispatcher.drain).toHaveBeenCalledTimes(1);
    worker.wake();
    await tick();
    expect(dispatcher.drain).toHaveBeenCalledTimes(2);
  });

  it('schedules the next pending event [CA-10]', async () => {
    delay = 2000;
    worker.start();
    await tick();
    expect(worker.scheduled).toBe(true);
    delay = null;
    await tick(2000);
    expect(dispatcher.drain).toHaveBeenCalledTimes(2);
    expect(worker.scheduled).toBe(false);
  });

  it('runs again when woken during a run [CA-10]', async () => {
    dispatcher.drain.mockImplementationOnce(async () => {
      worker.wake();
      return 0;
    });
    worker.start();
    await tick();
    expect(dispatcher.drain).toHaveBeenCalledTimes(2);
  });

  it('retries after a database failure and stops cleanly [CA-08]', async () => {
    dispatcher.drain.mockRejectedValueOnce(new Error('down'));
    worker.start();
    await tick();
    expect(logger.warn).toHaveBeenCalledOnce();
    expect(worker.scheduled).toBe(true);
    await worker.stop();
    expect(worker.scheduled).toBe(false);
  });
});
