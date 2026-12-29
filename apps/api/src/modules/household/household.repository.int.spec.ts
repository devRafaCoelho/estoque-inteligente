import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import { HouseholdRepository } from './household.repository.js';
import { InviteRepository } from './invite.repository.js';
import { MemberRepository } from './member.repository.js';

const DAY = 86_400_000;

describe('household repositories', () => {
  let db: TestDb;
  let households: HouseholdRepository;
  let members: MemberRepository;
  let invites: InviteRepository;

  const newHousehold = async () => {
    const owner = await db.createUser();
    const household = await households.create({
      name: 'Casa',
      ownerUserId: owner.id,
    });
    await members.create({
      householdId: household.id,
      userId: owner.id,
      role: 'owner',
    });
    return { owner, household };
  };
  const newInvite = (
    household: { id: string; ownerUserId: string },
    data: { email?: string; expiresAt?: Date } = {},
  ) =>
    invites.create({
      householdId: household.id,
      invitedByUserId: household.ownerUserId,
      tokenHash: randomBytes(32).toString('hex'),
      role: 'member',
      email: 'guest@example.com',
      expiresAt: new Date(Date.now() + DAY),
      ...data,
    });

  beforeAll(async () => {
    db = await createTestDb();
    households = new HouseholdRepository(db.tx);
    members = new MemberRepository(db.tx);
    invites = new InviteRepository(db.tx);
  });
  afterAll(() => db.close());

  it.each(['user', 'household'])(
    'serializes transactions on the %s lock [CA-02]',
    async (kind) => {
      const { owner, household } = await newHousehold();
      const lock = () =>
        kind === 'user'
          ? households.lockUser(owner.id)
          : households.lock(household.id);
      const order: string[] = [];
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      let acquired = () => {};
      const ready = new Promise<void>((resolve) => (acquired = resolve));

      const first = db.tx.run(async () => {
        await lock();
        acquired();
        await held;
        order.push('first');
      });
      await ready;
      const second = db.tx.run(async () => {
        await lock();
        order.push('second');
      });
      // Espera a segunda transação ficar bloqueada no Postgres.
      for (;;) {
        const [row] = await db.prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        if (row?.waiting) break;
        await new Promise((r) => setTimeout(r, 20));
      }
      release();
      await Promise.all([first, second]);

      expect(order).toEqual(['first', 'second']);
    },
  );

  it('lists the owner first and then by joining order [CA-05]', async () => {
    const { owner, household } = await newHousehold();
    const [late, early] = [await db.createUser(), await db.createUser()];
    await db.prisma.householdMember.createMany({
      data: [
        {
          householdId: household.id,
          userId: late.id,
          role: 'member',
          joinedAt: new Date(Date.now() - DAY),
        },
        {
          householdId: household.id,
          userId: early.id,
          role: 'member',
          joinedAt: new Date(Date.now() - 2 * DAY),
        },
      ],
    });

    const list = await members.list(household.id);

    expect(list.map((m) => m.userId)).toEqual([owner.id, early.id, late.id]);
    expect(await members.count(household.id)).toBe(3);
    expect((await members.findByUser(late.id))?.household.id).toBe(
      household.id,
    );
    await members.remove(household.id, late.id);
    expect(await members.findByUser(late.id)).toBeNull();
  });

  it('lets only one of two concurrent accepts win [CA-09]', async () => {
    const { household } = await newHousehold();
    const invite = await newInvite(household);

    const results = await Promise.all([
      db.tx.run(() => invites.accept(invite.id)),
      db.tx.run(() => invites.accept(invite.id)),
    ]);

    expect(results.sort()).toEqual([false, true]);
    expect(await invites.revoke(invite.id)).toBe(false);
  });

  it('lists only pending invites and replaces expired ones [CA-07]', async () => {
    const { household } = await newHousehold();
    const pending = await newInvite(household);
    const expired = await newInvite(household, {
      email: 'Old_One@example.com',
      expiresAt: new Date(Date.now() - DAY),
    });
    const other = await newInvite(household, {
      email: 'oldxone@example.com',
      expiresAt: new Date(Date.now() - DAY),
    });
    const revoked = await newInvite(household, { email: 'r@example.com' });
    await invites.revoke(revoked.id);

    expect((await invites.listPending(household.id)).map((i) => i.id)).toEqual([
      pending.id,
    ]);
    expect(await invites.accept(expired.id)).toBe(false);
    expect(
      (await invites.findOpen(household.id, 'old_one@example.com'))?.id,
    ).toBe(expired.id);

    await invites.revokeOpen(household.id, 'old_one@example.com');

    expect((await invites.findById(expired.id))?.revokedAt).not.toBeNull();
    expect((await invites.findByHash(other.tokenHash))?.revokedAt).toBeNull();
  });

  it('treats malformed ids as missing', async () => {
    const { owner, household } = await newHousehold();

    expect(await households.findById('nope')).toBeNull();
    expect(await households.lock('nope')).toBe(false);
    expect(await members.find(household.id, 'nope')).toBeNull();
    expect(await members.find('nope', owner.id)).toBeNull();
    expect(await invites.findById('nope')).toBeNull();
  });

  it('renames and dissolves a household', async () => {
    const { owner, household } = await newHousehold();
    const product = await db.prisma.product.create({
      data: { userId: owner.id, householdId: household.id, name: 'Arroz' },
    });

    expect((await households.rename(household.id, 'Lar'))?.name).toBe('Lar');
    expect((await households.findOwnedBy(owner.id))?.id).toBe(household.id);
    await households.delete(household.id);

    expect(await households.rename(household.id, 'Lar')).toBeNull();
    expect(
      (await db.prisma.product.findUnique({ where: { id: product.id } }))
        ?.householdId,
    ).toBeNull();
  });
});
