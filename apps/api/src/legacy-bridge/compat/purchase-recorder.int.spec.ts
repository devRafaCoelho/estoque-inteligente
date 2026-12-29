import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import type { PurchaseToRecord } from '../../modules/inventory/application/ports/purchase-recorder.js';
import { CompatPurchaseRecorder } from './purchase-recorder.js';

describe('CompatPurchaseRecorder', () => {
  let db: TestDb;
  let recorder: CompatPurchaseRecorder;
  const purchase = async (): Promise<PurchaseToRecord> => {
    const { id: userId } = await db.createUser();
    const { id: intakeId } = await db.prisma.stockIntake.create({
      data: { userId, source: 'manual' },
    });
    return {
      userId,
      intakeId,
      storeName: 'Mercado',
      purchasedAt: new Date('2026-12-20T00:00:00Z'),
      total: 9,
      lines: [
        {
          productId: null,
          name: 'Leite',
          quantity: 2,
          unit: 'un',
          unitPrice: 4.5,
          total: 9,
          category: 'other',
        },
      ],
    };
  };

  beforeAll(async () => {
    db = await createTestDb();
    recorder = new CompatPurchaseRecorder(db.tx);
  });
  afterAll(() => db.close());

  it('stores the purchase with its lines [CA-03]', async () => {
    const data = await purchase();
    const saved = await db.tx.run(() => recorder.record(data));
    expect(saved).toMatchObject({
      totalAmount: 9,
      storeName: 'Mercado',
      purchasedAt: data.purchasedAt,
    });
    expect(
      await db.prisma.purchaseItem.count({ where: { purchaseId: saved.id } }),
    ).toBe(1);
  });

  it('rolls back with the transaction [CA-03]', async () => {
    const data = await purchase();
    await expect(
      db.tx.run(async () => {
        await recorder.record(data);
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(
      await db.prisma.purchase.count({ where: { intakeId: data.intakeId } }),
    ).toBe(0);
  });
});
