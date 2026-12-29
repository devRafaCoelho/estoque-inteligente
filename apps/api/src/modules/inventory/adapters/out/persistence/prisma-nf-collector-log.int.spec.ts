import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { nfKey } from '../../../../../../test/fake-nf.js';
import { createTestDb, type TestDb } from '../../../../../../test/test-db.js';
import { PrismaNfCollectorLog } from './prisma-nf-collector-log.js';

describe('PrismaNfCollectorLog', () => {
  let db: TestDb;
  beforeAll(async () => {
    db = await createTestDb();
  });
  afterAll(() => db.close());

  it('summarizes only the attempts of the user [CA-15]', async () => {
    const log = new PrismaNfCollectorLog(db.tx);
    const me = (await db.createUser()).id;
    const other = (await db.createUser()).id;
    const base = { stateCode: 'SP', accessKey: nfKey('SP'), metadata: {} };
    await log.record({ ...base, userId: me, success: true });
    await log.record({
      ...base,
      userId: me,
      success: false,
      errorMessage: 'x',
    });
    await log.record({ ...base, userId: other, success: true });
    await db.prisma.nfCollectorLog.create({
      data: { ...base, userId: me, success: true, createdAt: new Date(0) },
    });

    expect(await log.stats(me, 7)).toEqual([
      { stateCode: 'SP', total: 2, successes: 1, failures: 1 },
    ]);
  });
});
