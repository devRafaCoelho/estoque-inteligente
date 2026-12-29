import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMigratedDatabase } from '../../../test/database.js';
import { testConfig } from '../../../test/test-config.js';
import { PrismaService } from './prisma.service.js';
import { isUniqueViolation, TransactionRunner } from './transaction-runner.js';

describe('TransactionRunner', () => {
  let prisma: PrismaService;
  let tx: TransactionRunner;
  const create = (email: string) =>
    tx.client.user.create({ data: { firstName: 'Ana', email } });

  beforeAll(async () => {
    prisma = new PrismaService(
      testConfig({ DATABASE_URL: await createMigratedDatabase() }),
    );
    tx = new TransactionRunner(prisma);
  });
  afterAll(() => prisma.$disconnect());

  it('commits writes from nested calls together [CA-01]', async () => {
    await tx.run(async () => {
      const user = await create('ok@example.com');
      await tx.run(async () => {
        await tx.client.userPreferences.create({ data: { userId: user.id } });
      });
    });

    expect(await prisma.userPreferences.count()).toBe(1);
  });

  it('rolls back the first write when the second fails [CA-01]', async () => {
    const error: unknown = await tx
      .run(async () => {
        await create('rollback@example.com');
        await create('rollback@example.com');
      })
      .catch((e: unknown) => e);

    expect(isUniqueViolation(error)).toBe(true);
    expect(
      await prisma.user.count({ where: { email: 'rollback@example.com' } }),
    ).toBe(0);
    expect(tx.client).toBe(prisma);
  });

  it('keeps parallel transactions isolated', async () => {
    // Barreiras garantem que as duas transações estejam abertas ao mesmo tempo.
    const barrier = () => {
      let arrived = 0;
      let release = () => {};
      const done = new Promise<void>((resolve) => (release = resolve));
      return () => {
        if (++arrived === 2) release();
        return done;
      };
    };
    const written = barrier();
    const read = barrier();
    const observe = (email: string) =>
      tx.run(async () => {
        await create(email);
        await written();
        const total = await tx.client.user.count({
          where: { email: { in: ['a@example.com', 'b@example.com'] } },
        });
        await read();
        return total;
      });

    expect(
      await Promise.all([observe('a@example.com'), observe('b@example.com')]),
    ).toEqual([1, 1]);
  });
});
