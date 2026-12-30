import { PreferencesRepository } from '../src/modules/account/preferences.repository.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CatalogDirectoryService } from '../src/modules/catalog/catalog-directory.service.js';
import { ProductRepository } from '../src/modules/catalog/product.repository.js';
import { AccountDirectoryService } from '../src/modules/account/account-directory.service.js';
import { UserRepository } from '../src/modules/account/user.repository.js';
import type { HouseholdDataAttacher } from '../src/modules/household/household-data.attacher.js';
import { HouseholdRepository } from '../src/modules/household/household.repository.js';
import { HouseholdService } from '../src/modules/household/household.service.js';
import { MemberRepository } from '../src/modules/household/member.repository.js';
import { createTestDb, type TestDb } from './test-db.js';

describe('HouseholdService transaction', () => {
  let db: TestDb;
  const build = (...attachers: HouseholdDataAttacher[]) =>
    new HouseholdService(
      new HouseholdRepository(db.tx),
      new MemberRepository(db.tx),
      new AccountDirectoryService(
        new UserRepository(db.tx),
        new PreferencesRepository(db.tx),
      ),
      [new CatalogDirectoryService(new ProductRepository(db.tx)), ...attachers],
      db.tx,
      { info: () => {}, warn: () => {} },
    );

  beforeAll(async () => {
    db = await createTestDb();
  });
  afterAll(() => db.close());

  it('rolls everything back when an attacher fails [CA-01]', async () => {
    const user = await db.createUser();
    const product = await db.prisma.product.create({
      data: { userId: user.id, name: 'Arroz' },
    });
    const service = build({
      attachSoloData: () => Promise.reject(new Error('boom')),
    });

    await expect(service.create(user.id, 'Casa')).rejects.toThrow('boom');

    expect(await db.prisma.household.count()).toBe(0);
    expect(await db.prisma.householdMember.count()).toBe(0);
    expect(
      await db.prisma.product.findUnique({ where: { id: product.id } }),
    ).toMatchObject({ householdId: null });
  });
});
