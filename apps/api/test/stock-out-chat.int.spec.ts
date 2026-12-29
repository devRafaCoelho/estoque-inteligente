import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { DailyRateLimiter } from '../src/shared/rate-limit/daily-rate-limiter.js';
import { startContractApp, type ContractApp } from './contract-client.js';

interface ToolResult {
  content: string;
  payload: Record<string, unknown>;
}

describe('legacy assistant stock-out proposals', () => {
  let app: ContractApp;

  beforeAll(async () => {
    app = await startContractApp();
  });
  afterAll(() => app.close());

  it('creates the draft through inventory without using quota [CA-05]', async () => {
    const { token, user } = await app.signUp();
    const prisma = app.get(PrismaService);
    await prisma.product.create({
      data: { userId: user.id, name: 'Leite', quantity: 5 },
    });
    const res = await app.call('POST', '/api/chat/messages', {
      token,
      body: { message: 'dê baixa em 1 leite' },
    });
    expect(res.status).toBeLessThan(300);
    const { reply } = (await res.json()) as { reply: ToolResult };

    const row = await prisma.stockOut.findFirstOrThrow({
      where: { userId: user.id },
    });
    expect(row.source).toBe('chat');
    expect(reply.payload).toMatchObject({
      type: 'stock_out_draft',
      stockOutId: row.id,
      itemCount: 1,
    });
    expect(app.logs()).toContainEqual(
      expect.objectContaining({
        event: 'inventory.stock_out_drafted',
        source: 'chat',
      }),
    );
    expect(app.get(DailyRateLimiter).used(user.id, 'parse')).toBe(0);
  });

  it('delivers business errors to the assistant [CA-05]', async () => {
    const { user } = await app.signUp();
    const tools = createRequire(import.meta.url)(
      '@estoque/legacy-api/src/services/ChatToolsService.js',
    ) as {
      executeTool(id: string, name: string, args: object): Promise<ToolResult>;
    };

    const result = await tools.executeTool(user.id, 'propose_stock_out', {
      text: 'dê baixa em 1 leite',
    });

    expect(result).toMatchObject({
      content:
        'Nenhum produto do texto foi encontrado no estoque. Confira os nomes e tente novamente.',
      payload: { error: 'parse_failed', statusCode: 422 },
    });
  });
});
