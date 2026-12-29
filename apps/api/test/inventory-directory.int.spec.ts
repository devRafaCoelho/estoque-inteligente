import { Inject, Injectable, Module } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { InventoryDirectory } from '../src/modules/inventory/adapters/in/inventory-directory.js';
import { CLOCK } from '../src/modules/inventory/application/ports/clock.js';
import { InventoryLedgerModule } from '../src/modules/inventory/inventory-ledger.module.js';
import { ConfigModule } from '../src/shared/config/config.module.js';
import { DatabaseModule } from '../src/shared/database/database.module.js';
import {
  householdScope,
  type HouseholdScope,
} from '../src/shared/household-scope/household-scope.js';
import { FixedClock } from './inventory-fakes.js';
import { createTestDb, type TestDb } from './test-db.js';

const day = (n: number) => new Date(Date.UTC(2026, 0, n, 12));

// Faz o papel de outro módulo que consome o serviço público.
@Injectable()
class Consumer {
  constructor(
    @Inject(InventoryDirectory) readonly directory: InventoryDirectory,
  ) {}
}
@Module({ imports: [InventoryLedgerModule], providers: [Consumer] })
class ConsumerModule {}

describe('InventoryDirectory', () => {
  let db: TestDb;
  let moduleRef: TestingModule;
  let directory: InventoryDirectory;

  const solo = async () => householdScope((await db.createUser()).id, null);
  const add = async (scope: HouseholdScope, name = 'Arroz') =>
    (
      await db.prisma.product.create({
        data: { ...scope, name, quantity: 10, unit: 'kg' },
      })
    ).id;
  const out = (userId: string, productId: string, at: Date) => ({
    userId,
    productId,
    type: 'out' as const,
    quantity: 1,
    unit: 'kg' as const,
    quantityBefore: 10,
    quantityAfter: 9,
    createdAt: at,
  });

  beforeAll(async () => {
    db = await createTestDb();
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot(db.config),
        DatabaseModule,
        ConsumerModule,
      ],
    })
      .overrideProvider(CLOCK)
      .useValue(new FixedClock(day(22)))
      .compile();
    directory = moduleRef.get(Consumer).directory;
  });
  afterAll(async () => {
    await moduleRef.close();
    await db.close();
  });

  it('uses a fixed number of queries [CA-16]', async () => {
    const scope = await solo();
    const foreign = await add(await solo());
    const ids: string[] = [];
    for (let i = 0; i < 20; i++) ids.push(await add(scope, `Item ${i}`));
    await db.prisma.stockMovement.createMany({
      data: [...ids, foreign].map((id) => out(scope.userId, id, day(1))),
    });

    const count = async (size: number) => {
      const wanted = [...ids.slice(0, size), foreign];
      await directory.estimate(scope, wanted);
      const spy = vi.spyOn(pg.Client.prototype, 'query');
      try {
        const found = await directory.estimate(scope, wanted);
        expect(found).toHaveLength(size);
        expect(found.every((e) => e.outCount === 1)).toBe(true);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };

    const few = await count(2);
    expect(few).toBeGreaterThan(0);
    expect(await count(20)).toBe(few);
    expect(await directory.estimateOne(scope, foreign)).toBeNull();
    expect(await directory.estimate(scope)).toHaveLength(20);
  });

  it('considers outs from every household member [CA-16]', async () => {
    const owner = await db.createUser();
    const member = await db.createUser();
    const house = await db.prisma.household.create({
      data: { name: 'Casa', ownerUserId: owner.id },
    });
    const scope = householdScope(owner.id, house.id);
    const id = await add(scope);
    await db.prisma.stockMovement.createMany({
      data: [out(owner.id, id, day(1)), out(member.id, id, day(8))],
    });

    const estimate = await directory.estimateOne(
      householdScope(member.id, house.id),
      id,
    );

    expect(estimate).toMatchObject({
      productId: id,
      unit: 'kg',
      quantity: 10,
      outCount: 2,
      expectedCycleDays: 7,
      avgWeeklyUsage: 2,
      lastConsumedAt: day(8).toISOString(),
      source: 'movements',
      suggestedQuantity: 2,
    });
  });

  it('limits the history to the 100 most recent outs', async () => {
    const scope = await solo();
    const id = await add(scope);
    await db.prisma.stockMovement.createMany({
      data: Array.from({ length: 105 }, (_, i) =>
        out(scope.userId, id, day(i - 90)),
      ),
    });

    expect((await directory.estimateOne(scope, id))?.outCount).toBe(100);
  });
});
