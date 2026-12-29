import { randomUUID } from 'node:crypto';
import {
  AccountDeleteResponseSchema,
  HouseholdInviteCreatedResponseSchema,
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

describe('account deletion', () => {
  let app: ContractApp;
  let prisma: PrismaService;

  const person = async () => {
    const user = await prisma.user.create({
      data: { firstName: 'Bia', email: uniqueEmail() },
    });
    return { id: user.id, email: user.email, token: app.legacyToken(user) };
  };
  const remove = (token: string) =>
    app.call('DELETE', '/api/users/me', { token });
  const removed = (token: string) =>
    app.ok(remove(token), AccountDeleteResponseSchema);
  const createHousehold = async (token: string) =>
    (
      await app.ok(
        app.call('POST', '/api/households', { token, body: { name: 'Casa' } }),
        HouseholdResponseSchema,
        201,
      )
    ).household.id;
  const join = async (
    owner: { token: string },
    id: string,
    guest: { token: string; email: string },
  ) => {
    const invite = await app.ok(
      app.call('POST', `/api/households/${id}/invites`, {
        token: owner.token,
        body: { email: guest.email },
      }),
      HouseholdInviteCreatedResponseSchema,
      201,
    );
    await app.ok(
      app.call('POST', '/api/households/invites/accept', {
        token: guest.token,
        body: { token: invite.token },
      }),
      MyHouseholdResponseSchema,
    );
  };

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('refuses an owner with other members [CA-13]', async () => {
    const owner = await person();
    const id = await createHousehold(owner.token);
    await join(owner, id, await person());

    await app.fail(
      remove(owner.token),
      409,
      'Não é possível excluir a conta sendo dono de uma família com outros membros. Remova os membros ou saia da conta familiar primeiro.',
    );

    expect(
      await prisma.user.findUnique({ where: { id: owner.id } }),
    ).toMatchObject({ status: 'active', email: owner.email });
    expect(
      await prisma.householdMember.count({ where: { householdId: id } }),
    ).toBe(2);
  });

  it('anonymizes a member and keeps household data [CA-14]', async () => {
    const owner = await person();
    const id = await createHousehold(owner.token);
    const { token, user } = await app.signUp();
    await join(owner, id, { token, email: user.email });
    const personal = {
      lastName: 'Souza',
      avatarUrl: 'https://img.test/a.png',
      phone: '11999999999',
      cpf: '12345678909',
      zipCode: '01001000',
      street: 'Rua',
      streetNumber: '1',
      complement: 'A',
      neighborhood: 'Centro',
      city: 'São Paulo',
      defaultState: 'SP',
    };
    await prisma.user.update({ where: { id: user.id }, data: personal });
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: 'h'.repeat(64),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    await prisma.pushSubscription.create({
      data: {
        userId: user.id,
        endpoint: 'https://push.test/del',
        p256dhKey: 'k',
        authKey: 'a',
      },
    });
    const product = await prisma.product.create({
      data: { userId: user.id, householdId: id, name: 'Arroz' },
    });

    await removed(token);

    const where = { userId: user.id };
    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row).toMatchObject({
      ...Object.fromEntries(Object.keys(personal).map((k) => [k, null])),
      firstName: 'Conta excluída',
      email: `deleted+${user.id}@anon.invalid`,
      passwordHash: null,
      status: 'deleted',
    });
    expect(row.deletedAt).not.toBeNull();
    expect(await prisma.householdMember.count({ where })).toBe(0);
    expect(await prisma.userAuthIdentity.count({ where })).toBe(0);
    expect(await prisma.passwordResetToken.count({ where })).toBe(0);
    expect(await prisma.pushSubscription.count({ where })).toBe(0);
    expect(
      await prisma.product.findUnique({ where: { id: product.id } }),
    ).toMatchObject({ householdId: id });
    expect(app.logs().map((log) => log.event)).toContain('account.deleted');

    await removed(token);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))
        .deletedAt,
    ).toEqual(row.deletedAt);
    // O e-mail fica livre e o token antigo não cria outra casa.
    await app.signUp(user.email);
    await app.fail(
      app.call('POST', '/api/households', { token, body: { name: 'Casa' } }),
      404,
    );
  });

  it('dissolves the household of a lone owner', async () => {
    const owner = await person();
    const id = await createHousehold(owner.token);

    await Promise.all([removed(owner.token), removed(owner.token)]);

    expect(await prisma.household.count({ where: { id } })).toBe(0);
  });

  it('rolls back the household exit when a later step fails', async () => {
    const owner = await person();
    const id = await createHousehold(owner.token);
    // Ocupa o e-mail anônimo para a última escrita falhar.
    await prisma.user.create({
      data: { firstName: 'X', email: `deleted+${owner.id}@anon.invalid` },
    });

    await app.fail(remove(owner.token), 409);

    expect(await prisma.household.count({ where: { id } })).toBe(1);
    expect(
      await prisma.user.findUnique({ where: { id: owner.id } }),
    ).toMatchObject({ status: 'active' });
  });

  it('serves the route only from Nest [CA-15]', async () => {
    await app.fail(app.call('DELETE', '/api/users/me'), 401);
    await app.expectMigrated(
      [['DELETE', '/api/users/me']],
      app.legacyToken({ id: randomUUID(), email: 'x@example.com' }),
    );
  });
});
