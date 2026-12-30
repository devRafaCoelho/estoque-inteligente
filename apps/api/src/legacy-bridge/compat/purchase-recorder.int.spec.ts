import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { intakeEvent } from '../../../test/event-fixtures.js';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import { EventConsumers } from '../../shared/outbox/event-consumers.js';
import { CompatPurchaseRecorder } from './purchase-recorder.js';

describe('CompatPurchaseRecorder', () => {
  let db: TestDb;
  let recorder: CompatPurchaseRecorder;
  const event = async () => {
    const { id: userId } = await db.createUser();
    const { id: intakeId } = await db.prisma.stockIntake.create({
      data: { userId, source: 'manual' },
    });
    return intakeEvent(userId, { intakeId });
  };

  beforeAll(async () => {
    db = await createTestDb();
    recorder = new CompatPurchaseRecorder(db.tx, new EventConsumers());
  });
  afterAll(() => db.close());

  it('stores the purchase once with the reserved id [CA-04]', async () => {
    const data = await event();
    await db.tx.run(() => recorder.handle(data));
    await db.tx.run(() => recorder.handle(data));
    const saved = await db.prisma.purchase.findUniqueOrThrow({
      where: { intakeId: data.intakeId },
      include: { purchaseItems: true },
    });
    expect(saved.id).toBe(data.purchaseId);
    expect(saved.totalAmount.toNumber()).toBe(9);
    expect(saved.purchaseItems).toHaveLength(1);
  });

  it('rolls back with the transaction [CA-06]', async () => {
    const data = await event();
    await expect(
      db.tx.run(async () => {
        await recorder.handle(data);
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(
      await db.prisma.purchase.count({ where: { intakeId: data.intakeId } }),
    ).toBe(0);
  });
});
