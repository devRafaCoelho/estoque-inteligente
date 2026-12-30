import pg from 'pg';
import { vi } from 'vitest';

/** Quantos comandos SQL `work` envia ao banco. */
export async function countQueries(work: () => Promise<unknown>) {
  await work();
  const spy = vi.spyOn(pg.Client.prototype, 'query');
  try {
    await work();
    return spy.mock.calls.length;
  } finally {
    spy.mockRestore();
  }
}
