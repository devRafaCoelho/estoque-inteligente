import { createRequire } from 'node:module';
import { Controller, Get } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import {
  CurrentScope,
  Scoped,
} from '../src/shared/household-scope/household-scope.guard.js';
import {
  scopeSql,
  scopeWhere,
  type HouseholdScope,
} from '../src/shared/household-scope/household-scope.js';
import {
  HOUSEHOLD_SCOPE_RESOLVER,
  type HouseholdScopeResolver,
} from '../src/shared/household-scope/household-scope.resolver.js';
import { createMigratedDatabase, query } from './database.js';
import { startSingleProcess, type SingleProcess } from './single-process.js';

interface LegacyScope {
  resolveScope(userId: string): Promise<HouseholdScope>;
  resolveHouseholdUserIds(userId: string): Promise<string[]>;
  scopePredicate(scope: HouseholdScope): { clause: string; values: unknown[] };
}

@Controller('probe')
@Scoped()
class ScopedProbe {
  @Get('scope')
  @Scoped()
  scope(@CurrentScope() scope: HouseholdScope) {
    return scope;
  }
}

describe('HouseholdScope parity with legacy', () => {
  let db: string;
  let s: SingleProcess;
  let prisma: PrismaService;
  let resolver: HouseholdScopeResolver;
  let legacy: LegacyScope;

  const user = (name: string) =>
    prisma.user.create({
      data: { firstName: name, email: `${name}@example.com` },
    });
  const household = async (ownerId: string, memberIds: string[] = []) => {
    const h = await prisma.household.create({
      data: { name: 'Casa', ownerUserId: ownerId },
    });
    await prisma.householdMember.createMany({
      data: [ownerId, ...memberIds].map((userId, i) => ({
        householdId: h.id,
        userId,
        role: i === 0 ? 'owner' : 'member',
        joinedAt: new Date(Date.now() + i * 1000),
      })),
    });
    return h.id;
  };
  const product = (userId: string, householdId: string | null = null) =>
    prisma.product.create({ data: { userId, householdId, name: 'Item' } });

  beforeAll(async () => {
    db = await createMigratedDatabase();
    s = await startSingleProcess(db, [ScopedProbe]);
    prisma = s.get(PrismaService);
    resolver = s.get<HouseholdScopeResolver>(HOUSEHOLD_SCOPE_RESOLVER);
    legacy = createRequire(import.meta.url)(
      '@estoque/legacy-api/src/utils/resolveScope.js',
    ) as LegacyScope;
  });
  afterAll(() => s.close());

  it('selects the same records and members as legacy [CA-12]', async () => {
    const [solo, owner, member, other] = [
      await user('solo'),
      await user('owner'),
      await user('member'),
      await user('other'),
    ];
    const home = await household(owner.id, [member.id]);
    const away = await household(other.id);
    await product(solo.id);
    await product(owner.id, home);
    await product(member.id, home);
    // Dados individuais anteriores ao convite ficam fora do escopo da casa.
    await product(member.id);
    await product(other.id, away);

    const sizes: number[] = [];
    for (const { id } of [solo, owner, member, other]) {
      const scope = await resolver.resolve(id);
      const expected = await legacy.resolveScope(id);
      expect(scope).toEqual(expected);
      expect(await resolver.memberIds(scope)).toEqual(
        await legacy.resolveHouseholdUserIds(id),
      );

      const { clause, values } = legacy.scopePredicate(expected);
      const ids = (
        await query<{ id: string }>(
          db,
          `SELECT id FROM products WHERE ${clause} ORDER BY id`,
          values,
        )
      ).map((r) => r.id);
      const viaWhere = await prisma.product.findMany({
        where: scopeWhere(scope),
        orderBy: { id: 'asc' },
        select: { id: true },
      });
      const viaSql = await prisma.$queryRaw<{ id: string }[]>`
        SELECT p.id FROM products p WHERE ${scopeSql(scope, 'p')} ORDER BY p.id`;
      expect(viaWhere.map((r) => r.id)).toEqual(ids);
      expect(viaSql.map((r) => r.id)).toEqual(ids);
      sizes.push(ids.length);
    }
    expect(sizes).toEqual([1, 2, 2, 1]);
  });

  it('delivers the scope to a scoped route [CA-12]', async () => {
    const ana = await user('ana');
    const home = await household(ana.id);

    const res = await fetch(`${s.url}/probe/scope`, {
      headers: { Authorization: `Bearer ${s.legacyToken(ana)}` },
    });

    expect(await res.json()).toEqual({ userId: ana.id, householdId: home });
    expect((await fetch(`${s.url}/probe/scope`)).status).toBe(401);
  });

  it('identifies the owner of the scope', async () => {
    const owner = await user('dona');
    const member = await user('membro');
    expect(await resolver.isOwner(await resolver.resolve(member.id))).toBe(
      true,
    );
    await household(owner.id, [member.id]);
    expect(await resolver.isOwner(await resolver.resolve(owner.id))).toBe(true);
    expect(await resolver.isOwner(await resolver.resolve(member.id))).toBe(
      false,
    );
  });
});
