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
import { startApiServer, type TestApiServer } from './api-server.js';
import { createMigratedDatabase } from './database.js';

@Controller('probe')
@Scoped()
class ScopedProbe {
  @Get('scope')
  @Scoped()
  scope(@CurrentScope() scope: HouseholdScope) {
    return scope;
  }
}

describe('HouseholdScope resolution', () => {
  let db: string;
  let s: TestApiServer;
  let prisma: PrismaService;
  let resolver: HouseholdScopeResolver;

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
    s = await startApiServer(db, [ScopedProbe]);
    prisma = s.get(PrismaService);
    resolver = s.get<HouseholdScopeResolver>(HOUSEHOLD_SCOPE_RESOLVER);
  });
  afterAll(() => s.close());

  it('selects the records and members of each scope [CA-12]', async () => {
    const [solo, owner, member, other] = [
      await user('solo'),
      await user('owner'),
      await user('member'),
      await user('other'),
    ];
    const home = await household(owner.id, [member.id]);
    const away = await household(other.id);
    const mine = (await product(solo.id)).id;
    const shared = [
      (await product(owner.id, home)).id,
      (await product(member.id, home)).id,
    ].sort();
    // Dados individuais anteriores ao convite ficam fora do escopo da casa.
    await product(member.id);
    const theirs = (await product(other.id, away)).id;

    const cases: [string, string | null, string[], string[]][] = [
      [solo.id, null, [solo.id], [mine]],
      [owner.id, home, [owner.id, member.id], shared],
      [member.id, home, [owner.id, member.id], shared],
      [other.id, away, [other.id], [theirs]],
    ];
    for (const [id, householdId, members, ids] of cases) {
      const scope = await resolver.resolve(id);
      expect(scope).toEqual({ userId: id, householdId });
      expect(await resolver.memberIds(scope)).toEqual(members);
      const viaWhere = await prisma.product.findMany({
        where: scopeWhere(scope),
        orderBy: { id: 'asc' },
        select: { id: true },
      });
      const viaSql = await prisma.$queryRaw<{ id: string }[]>`
        SELECT p.id FROM products p WHERE ${scopeSql(scope, 'p')} ORDER BY p.id`;
      expect(viaWhere.map((r) => r.id)).toEqual(ids);
      expect(viaSql.map((r) => r.id)).toEqual(ids);
    }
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
