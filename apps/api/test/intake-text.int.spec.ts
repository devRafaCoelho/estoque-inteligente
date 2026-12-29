import { IntakeResponseSchema } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';

describe('POST /api/intakes/parse-text', () => {
  let app: ContractApp;
  let prisma: PrismaService;
  const parse = (token: string, body: object) =>
    app.call('POST', '/api/intakes/parse-text', { token, body });

  beforeAll(async () => {
    app = await startContractApp([], { AI_PARSE_DAILY_LIMIT: '2' });
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('drafts with the heuristic parser [CA-01] [CA-11]', async () => {
    const { token, user } = await app.signUp();
    const soap = await prisma.product.create({
      data: { userId: user.id, name: 'Sabonete', quantity: 1 },
    });
    await prisma.productAlia.create({
      data: { userId: user.id, productId: soap.id, alias: 'barra de banho' },
    });

    const { intake } = await app.ok(
      parse(token, { text: '2kg arroz, 1 leite' }),
      IntakeResponseSchema,
      201,
    );
    expect(intake).toMatchObject({
      source: 'natural_language',
      status: 'draft',
      parser: 'heuristic',
      items: [{ name: 'Arroz' }, { name: 'Leite' }],
    });

    const second = await app.ok(
      parse(token, { text: '1 barra de banho' }),
      IntakeResponseSchema,
      201,
    );
    expect(second.intake.items[0]?.productId).toBe(soap.id);
    expect(await prisma.stockMovement.count()).toBe(0);
  });

  it('rejects unreadable or oversized text [CA-02] [CA-17]', async () => {
    const { token } = await app.signUp();
    await app.fail(
      parse(token, { text: 'a, b, c' }),
      422,
      'Não consegui identificar itens. Tente: "2kg arroz, 1 leite, 500g feijão"',
    );
    await app.fail(parse(token, { text: 'sal,'.repeat(201) }), 422);
  });

  it('enforces the daily limit before validation [CA-05]', async () => {
    const { token } = await app.signUp();
    await app.fail(parse(token, {}), 422);
    await app.fail(parse(token, {}), 422);
    const problem = await app.fail(parse(token, {}), 429);
    expect(problem.details).toMatchObject({ code: 'ai_daily_limit' });
  });

  it('moves the route out of legacy [CA-18]', async () => {
    const { token } = await app.signUp();
    await app.expectMigrated([['POST', '/api/intakes/parse-text']], token);
  });
});
