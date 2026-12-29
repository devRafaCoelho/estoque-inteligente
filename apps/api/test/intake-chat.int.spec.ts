import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { DailyRateLimiter } from '../src/shared/rate-limit/daily-rate-limiter.js';
import { startContractApp, type ContractApp } from './contract-client.js';

interface ToolResult {
  content: string;
  payload: Record<string, unknown>;
}

describe('legacy assistant intake proposals', () => {
  let app: ContractApp;

  beforeAll(async () => {
    app = await startContractApp();
  });
  afterAll(() => app.close());

  it('creates the draft through inventory without using quota [CA-10]', async () => {
    const { token, user } = await app.signUp();
    const res = await app.call('POST', '/api/chat/messages', {
      token,
      body: { message: 'comprei 2kg de arroz e 1 leite' },
    });
    expect(res.status).toBeLessThan(300);
    const { reply } = (await res.json()) as { reply: ToolResult };

    const row = await app
      .get(PrismaService)
      .stockIntake.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.source).toBe('chat');
    expect(reply.payload).toMatchObject({
      type: 'intake_draft',
      intakeId: row.id,
      source: 'chat',
      itemCount: 2,
    });
    expect(app.logs()).toContainEqual(
      expect.objectContaining({
        event: 'inventory.intake_drafted',
        source: 'chat',
      }),
    );
    expect(app.get(DailyRateLimiter).used(user.id, 'parse')).toBe(0);
  });

  it('delivers business errors to the assistant [CA-10]', async () => {
    const { user } = await app.signUp();
    const tools = createRequire(import.meta.url)(
      '@estoque/legacy-api/src/services/ChatToolsService.js',
    ) as {
      executeTool(id: string, name: string, args: object): Promise<ToolResult>;
    };

    const result = await tools.executeTool(user.id, 'propose_intake', {
      text: 'a, b, c',
    });

    expect(result).toMatchObject({
      content:
        'Não consegui identificar itens. Tente: "2kg arroz, 1 leite, 500g feijão"',
      payload: { error: 'parse_failed', statusCode: 422 },
    });
  });
});
