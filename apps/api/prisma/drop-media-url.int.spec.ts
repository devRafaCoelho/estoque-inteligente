import { describe, expect, it } from 'vitest';
import { PrismaIntakeRepository } from '../src/modules/inventory/adapters/out/persistence/prisma-intake-repository.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { TransactionRunner } from '../src/shared/database/transaction-runner.js';
import {
  applyBaseline,
  createDatabase,
  migrate,
  query,
} from '../test/database.js';
import { testConfig } from '../test/test-config.js';

describe('drop media_url migration', () => {
  it('removes the column and keeps old intakes [CA-15]', async () => {
    const url = await createDatabase();
    const columns = () =>
      query(
        url,
        `SELECT 1 FROM information_schema.columns
         WHERE table_name = 'stock_intakes' AND column_name = 'media_url'`,
      );
    await applyBaseline(url);
    expect(await columns()).toHaveLength(1);
    const [row] = await query<{ id: string; user_id: string }>(
      url,
      `WITH u AS (
         INSERT INTO users (first_name, email) VALUES ('Ana', 'ana@example.com')
         RETURNING id)
       INSERT INTO stock_intakes (user_id, source, raw_input)
       SELECT id, 'receipt_photo', 'cupom' FROM u RETURNING id, user_id`,
    );
    if (!row) throw new Error('missing intake');

    await migrate(url);
    expect(await columns()).toHaveLength(0);

    const prisma = new PrismaService(testConfig({ DATABASE_URL: url }));
    try {
      const repo = new PrismaIntakeRepository(new TransactionRunner(prisma));
      const intake = await repo.find(row.user_id, row.id);
      expect(intake?.snapshot()).toMatchObject({
        source: 'receipt_photo',
        rawInput: 'cupom',
      });
      expect(await prisma.stockIntake.count()).toBe(1);
    } finally {
      await prisma.$disconnect();
    }
  });
});
