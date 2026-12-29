import { randomUUID } from 'node:crypto';
import {
  HouseholdInviteCreatedResponseSchema,
  HouseholdInviteListResponseSchema,
  HouseholdInviteRevokeResponseSchema,
  HouseholdLeaveResponseSchema,
  HouseholdMemberListResponseSchema,
  HouseholdMemberRemoveResponseSchema,
  HouseholdResponseSchema,
  MyHouseholdResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import {
  startContractApp,
  uniqueEmail,
  type ContractApp,
} from './contract-client.js';

interface Person {
  id: string;
  email: string;
  token: string;
}

describe('household routes', () => {
  let app: ContractApp;
  let prisma: PrismaService;
  const base = '/api/households';

  // Contas direto no banco: o foco aqui não é o cadastro.
  const person = async (): Promise<Person> => {
    const user = await prisma.user.create({
      data: {
        firstName: 'Ana',
        email: uniqueEmail(),
        avatarUrl: 'https://img.test/a.png',
      },
    });
    return { id: user.id, email: user.email, token: app.legacyToken(user) };
  };
  const call = (who: Person, method: string, path: string, body?: unknown) =>
    app.call(method, base + path, { token: who.token, body });
  const create = async (who: Person) =>
    (
      await app.ok(
        call(who, 'POST', '', { name: 'Casa' }),
        HouseholdResponseSchema,
        201,
      )
    ).household.id;
  const mine = (who: Person) =>
    app.ok(call(who, 'GET', '/me'), MyHouseholdResponseSchema);
  const invite = (who: Person, id: string, email: string) =>
    app.ok(
      call(who, 'POST', `/${id}/invites`, { email }),
      HouseholdInviteCreatedResponseSchema,
      201,
    );
  const accept = (who: Person, token: string) =>
    call(who, 'POST', '/invites/accept', { token });
  const join = async (owner: Person, id: string) => {
    const member = await person();
    const { token } = await invite(owner, id, member.email);
    await app.ok(accept(member, token), MyHouseholdResponseSchema);
    return member;
  };
  const householdOf = async (productId: string) =>
    (await prisma.product.findUniqueOrThrow({ where: { id: productId } }))
      .householdId;
  const product = (userId: string, householdId: string | null = null) =>
    prisma.product.create({ data: { userId, householdId, name: 'Arroz' } });

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('creates a household and moves solo data into it [CA-01, CA-03]', async () => {
    const owner = await person();
    const item = await product(owner.id);
    const gone = await prisma.product.create({
      data: { userId: owner.id, name: 'Velho', deletedAt: new Date() },
    });
    const list = await prisma.shoppingList.create({
      data: { userId: owner.id },
    });
    expect(await mine(owner)).toEqual({ household: null, membership: null });

    const id = await create(owner);

    expect(await mine(owner)).toMatchObject({
      household: { id, ownerUserId: owner.id },
      membership: { role: 'owner', userId: owner.id },
    });
    expect(await householdOf(item.id)).toBe(id);
    expect(await householdOf(gone.id)).toBeNull();
    expect(
      await prisma.shoppingList.findUnique({ where: { id: list.id } }),
    ).toMatchObject({ householdId: id });
  });

  it('lets only one of two concurrent creations win [CA-02]', async () => {
    const owner = await person();

    const results = await Promise.all(
      [1, 2].map(() => call(owner, 'POST', '', { name: 'Casa' })),
    );

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    await app.fail(call(owner, 'POST', '', { name: 'a' }), 422);
  });

  it('renames and lists members [CA-04, CA-05]', async () => {
    const owner = await person();
    const id = await create(owner);
    const first = await join(owner, id);
    const second = await join(owner, id);

    const renamed = await app.ok(
      call(owner, 'PATCH', `/${id}`, { name: 'Lar' }),
      HouseholdResponseSchema,
    );
    expect(renamed.household.name).toBe('Lar');
    await app.fail(
      call(first, 'PATCH', `/${id}`, { name: 'Outro' }),
      403,
      'Apenas o dono da conta familiar pode fazer isso',
    );
    await app.fail(
      call(owner, 'GET', '/not-a-uuid/members'),
      403,
      'Você não faz parte desta conta familiar',
    );

    const { members } = await app.ok(
      call(first, 'GET', `/${id}/members`),
      HouseholdMemberListResponseSchema,
    );
    expect(members.map((m) => m.userId)).toEqual([
      owner.id,
      first.id,
      second.id,
    ]);
    expect(members[0]).toMatchObject({
      email: owner.email,
      firstName: 'Ana',
      avatarUrl: 'https://img.test/a.png',
    });
  });

  it('manages invites [CA-06, CA-07]', async () => {
    const owner = await person();
    const id = await create(owner);
    const created = await invite(owner, id, 'guest@example.com');
    const expired = await invite(owner, id, 'late@example.com');
    const revoked = await invite(owner, id, 'no@example.com');
    await prisma.householdInvite.update({
      where: { id: expired.invite.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const revoke = (inviteId: string) =>
      call(owner, 'DELETE', `/${id}/invites/${inviteId}`);
    await app.ok(
      revoke(revoked.invite.id),
      HouseholdInviteRevokeResponseSchema,
    );

    expect(created.inviteUrl).toContain(
      `/conta-familiar/convite?token=${created.token}`,
    );
    expect(created).toMatchObject({ emailDelivered: false, emailError: null });
    const { invites } = await app.ok(
      call(owner, 'GET', `/${id}/invites`),
      HouseholdInviteListResponseSchema,
    );
    expect(invites).toEqual([created.invite]);

    await app.fail(revoke(revoked.invite.id), 409, 'Convite já foi cancelado');
    await app.fail(revoke('nope'), 404, 'Convite não encontrado');
    const other = await person();
    const foreign = await invite(other, await create(other), 'z@example.com');
    await app.fail(revoke(foreign.invite.id), 404);
    await app.fail(
      call(owner, 'POST', `/${id}/invites`, { email: 'guest@example.com' }),
      409,
    );
    await app.fail(
      call(owner, 'POST', `/${id}/invites`, { email: owner.email }),
      422,
    );
  });

  it('answers each invite state on accept [CA-08]', async () => {
    const owner = await person();
    const guest = await person();
    const id = await create(owner);
    const solo = await product(guest.id);

    const revoked = await invite(owner, id, guest.email);
    await call(owner, 'DELETE', `/${id}/invites/${revoked.invite.id}`);
    const gone = await app.fail(
      accept(guest, revoked.token),
      410,
      'Convite foi revogado',
    );
    expect(gone.type).toBe('urn:estoque-inteligente:problem:gone');

    const expired = await invite(owner, id, guest.email);
    await prisma.householdInvite.update({
      where: { id: expired.invite.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await app.fail(accept(guest, expired.token), 410, 'Convite expirado');
    await app.fail(
      accept(guest, 'f'.repeat(64)),
      404,
      'Convite não encontrado',
    );

    const { token } = await invite(owner, id, guest.email);
    await app.fail(accept(await person(), token), 403);
    expect(
      (await app.ok(accept(guest, token), MyHouseholdResponseSchema))
        .membership,
    ).toMatchObject({ role: 'member', householdId: id });
    await app.fail(accept(guest, token), 409, 'Convite já foi aceito');
    expect(await householdOf(solo.id)).toBeNull();
  });

  it('joins a single household on concurrent accepts [CA-09]', async () => {
    const guest = await person();
    const [a, b] = [await person(), await person()];
    const one = await invite(a, await create(a), guest.email);
    const two = await invite(b, await create(b), guest.email);

    const results = await Promise.all([
      accept(guest, one.token),
      accept(guest, two.token),
      accept(guest, one.token),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(
      await prisma.householdMember.count({ where: { userId: guest.id } }),
    ).toBe(1);
  });

  it('removes members, leaves and dissolves [CA-10, CA-11]', async () => {
    const owner = await person();
    const id = await create(owner);
    const removed = await join(owner, id);
    const leaving = await join(owner, id);
    const item = await product(removed.id, id);

    await app.fail(call(owner, 'DELETE', `/${id}/members/${owner.id}`), 422);
    await app.fail(
      call(owner, 'DELETE', `/${id}/members/${randomUUID()}`),
      404,
    );
    await app.ok(
      call(owner, 'DELETE', `/${id}/members/${removed.id}`),
      HouseholdMemberRemoveResponseSchema,
    );
    await app.fail(call(removed, 'GET', `/${id}/members`), 403);
    expect(await householdOf(item.id)).toBe(id);

    const leave = (who: Person) => call(who, 'POST', `/${id}/leave`);
    await app.fail(leave(owner), 422);
    expect(
      (await app.ok(leave(leaving), HouseholdLeaveResponseSchema)).dissolved,
    ).toBe(false);
    expect(
      (await app.ok(leave(owner), HouseholdLeaveResponseSchema)).dissolved,
    ).toBe(true);
    expect(await householdOf(item.id)).toBeNull();
  });

  it('logs events without invite secrets [CA-16]', async () => {
    const owner = await person();
    const guest = await person();
    const id = await create(owner);
    const { token, inviteUrl } = await invite(owner, id, guest.email);
    await accept(guest, token);

    const events = app.logs().map((log) => log.event);
    expect(events).toEqual(
      expect.arrayContaining([
        'household.created',
        'household.invite_created',
        'household.invite_accepted',
        'household.member_removed',
        'household.left',
        'household.dissolved',
      ]),
    );
    const raw = app.rawLogs.join('');
    for (const secret of [token, inviteUrl, guest.email, owner.email]) {
      expect(raw).not.toContain(secret);
    }
  });

  it('serves the migrated routes only from Nest [CA-15]', async () => {
    await app.fail(app.call('GET', `${base}/me`), 401);
    const routes: [string, string][] = [
      ['POST', ''],
      ['GET', '/me'],
      ['PATCH', '/:id'],
      ['GET', '/:id/members'],
      ['GET', '/:id/invites'],
      ['POST', '/:id/invites'],
      ['DELETE', '/:id/invites/:inviteId'],
      ['POST', '/invites/accept'],
      ['DELETE', '/:id/members/:userId'],
      ['POST', '/:id/leave'],
    ];
    await app.expectMigrated(
      routes.map(([method, path]) => [method, base + path]),
      (await person()).token,
    );
  });
});
