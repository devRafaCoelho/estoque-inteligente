import {
  ChatMessageResponseSchema,
  ChatSessionResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  LLM_PROVIDER,
  LlmError,
  type LlmOutput,
  type LlmProvider,
} from '../src/modules/assistant/application/ports/llm-provider.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { DailyRateLimiter } from '../src/shared/rate-limit/daily-rate-limiter.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { stockUser, type StockUser } from './stock-flows.js';

const SESSION = '/api/chat/session';
const MESSAGES = '/api/chat/messages';

describe('assistant routes', () => {
  let app: ContractApp;
  let prisma: PrismaService;
  let model: LlmOutput | null;
  const llm: LlmProvider = {
    async complete() {
      if (!model) throw new LlmError('timeout');
      return model;
    },
  };

  const open = (who: StockUser, query = '') =>
    app.ok(who.call('GET', SESSION + query), ChatSessionResponseSchema);
  const send = (who: StockUser, message: string, sessionId?: string | null) =>
    app.ok(
      who.call('POST', MESSAGES, { message, sessionId }),
      ChatMessageResponseSchema,
    );
  const ask = async (who: StockUser, message: string) =>
    (await send(who, message)).reply;
  const balance = async (id: string) =>
    Number(
      (await prisma.product.findUniqueOrThrow({ where: { id } })).quantity,
    );

  beforeAll(async () => {
    app = await startContractApp([[LLM_PROVIDER, llm]], {
      AI_CHAT_DAILY_LIMIT: '5',
    });
    prisma = app.get(PrismaService);
  });
  beforeEach(() => {
    model = null;
  });
  afterAll(() => app.close());

  it('reopens the same chat and keeps history [CA-01] [CA-02]', async () => {
    const me = await stockUser(app);
    const { session } = await open(me);
    expect((await open(me)).session.id).toBe(session.id);

    const sent = await send(me, 'oi', session.id);
    expect(sent.session.title).toBe('oi');
    expect(sent.messages).toEqual([sent.userMessage, sent.reply]);
    expect((await send(me, 'de novo', null)).messages).toHaveLength(4);

    const other = await stockUser(app);
    await app.fail(
      other.call('POST', MESSAGES, { message: 'oi', sessionId: session.id }),
      404,
      'Conversa não encontrada',
    );
    await app.fail(me.call('POST', MESSAGES, { message: '  ' }), 422);
    await app.fail(me.call('GET', `${SESSION}?cursor=bad`), 422);
  });

  it('returns the 40 latest messages and pages back [CA-02]', async () => {
    const me = await stockUser(app);
    const { session } = await open(me);
    await app.sql(
      `INSERT INTO chat_messages (session_id, role, content, created_at)
       SELECT $1, 'user', g::text, now() - interval '1 hour' + g * interval '1 second'
       FROM generate_series(1, 45) g`,
      [session.id],
    );
    const page = await open(me);
    expect(page.messages).toHaveLength(40);
    expect(page.messages.at(-1)?.content).toBe('45');
    const older = await open(me, `?cursor=${page.nextCursor}`);
    expect(older.messages.map((m) => m.content)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
    expect(older.nextCursor).toBeNull();
  });

  it('answers about the household stock [CA-03]', async () => {
    const owner = await stockUser(app);
    const member = await stockUser(app);
    await owner.household(member);
    await owner.intake([{ name: 'Arroz', quantity: 3, unit: 'kg' }]);
    const reply = await ask(member, 'quanto de arroz eu tenho?');
    expect(reply.content).toContain('3 kg de Arroz');
    expect((await open(owner)).messages).toEqual([]);
  });

  it('drafts without changing stock or parse quota [CA-04]', async () => {
    const me = await stockUser(app);
    const id = await me.product('Leite', 5);

    const intake = await ask(me, 'comprei 2kg de arroz e 1 leite');
    const row = await prisma.stockIntake.findFirstOrThrow({
      where: { userId: me.userId },
    });
    expect(row).toMatchObject({ source: 'chat', status: 'draft' });
    expect(intake.payload).toMatchObject({
      type: 'intake_draft',
      intakeId: row.id,
      source: 'chat',
      itemCount: 2,
    });

    const out = await ask(me, 'dê baixa em 1 leite');
    const outRow = await prisma.stockOut.findFirstOrThrow({
      where: { userId: me.userId },
    });
    expect(outRow).toMatchObject({ source: 'chat', status: 'draft' });
    expect(out.payload).toMatchObject({
      type: 'stock_out_draft',
      stockOutId: outRow.id,
      itemCount: 1,
    });

    expect(await balance(id)).toBe(5);
    expect(app.get(DailyRateLimiter).used(me.userId, 'parse')).toBe(0);
    for (const event of [
      'inventory.intake_drafted',
      'inventory.stock_out_drafted',
    ]) {
      expect(app.logs()).toContainEqual(
        expect.objectContaining({ event, source: 'chat' }),
      );
    }
  });

  it('suggests list items and summarizes spending [CA-05]', async () => {
    const me = await stockUser(app);
    await me.intake([{ name: 'Feijão', quantity: 3, unitPrice: 10 }]);
    await app.deliver();
    await me.product('Arroz', 0);

    expect((await ask(me, 'monte a lista')).payload).toMatchObject({
      type: 'shopping_list_proposal',
      itemNames: ['Arroz'],
    });
    expect(
      await prisma.shoppingList.count({ where: { userId: me.userId } }),
    ).toBe(0);
    expect((await ask(me, 'quanto gastei?')).payload).toMatchObject({
      type: 'finance_tip',
      month: { total: 30 },
    });
  });

  it('follows the model and falls back on failure [CA-06]', async () => {
    const me = await stockUser(app);
    model = { toolCall: { name: 'finance_tip', args: {} }, text: '' };
    expect((await ask(me, 'oi')).payload).toMatchObject({
      tool: 'finance_tip',
      parser: 'tools_gemini',
    });
    model = null;
    expect((await ask(me, 'oi')).payload.parser).toBe('tools_heuristic');
    expect(app.logs()).toContainEqual(
      expect.objectContaining({
        event: 'assistant.llm_fallback',
        reason: 'timeout',
      }),
    );
  });

  it('enforces a separate daily limit [CA-07]', async () => {
    const me = await stockUser(app);
    for (let i = 0; i < 5; i++) await ask(me, 'oi');
    const problem = await app.fail(
      me.call('POST', MESSAGES, { message: 'oi' }),
      429,
    );
    expect(problem).toMatchObject({ code: 'ai_daily_limit', limit: 5 });
    expect(app.get(DailyRateLimiter).used(me.userId, 'parse')).toBe(0);
    expect((await open(me)).messages).toHaveLength(10);
  });

  it('shows business errors and keeps text out of logs [CA-08]', async () => {
    const me = await stockUser(app);
    expect(await ask(me, 'dê baixa em 1 segredinho')).toMatchObject({
      content:
        'Nenhum produto do texto foi encontrado no estoque. Confira os nomes e tente novamente.',
      payload: { error: 'parse_failed', statusCode: 422 },
    });
    model = {
      toolCall: { name: 'propose_intake', args: { text: 'a, b, c' } },
      text: '',
    };
    expect(await ask(me, 'comprei')).toMatchObject({
      content:
        'Não consegui identificar itens. Tente: "2kg arroz, 1 leite, 500g feijão"',
      payload: { error: 'parse_failed', statusCode: 422 },
    });
    expect(app.logs()).toContainEqual(
      expect.objectContaining({
        event: 'assistant.replied',
        userId: me.userId,
        tool: 'propose_stock_out',
      }),
    );
    expect(app.rawLogs.join('')).not.toContain('segredinho');
  });

  it('requires auth, documents routes and drops chats [CA-09]', async () => {
    await app.fail(app.call('GET', SESSION), 401);
    await app.fail(
      app.call('POST', MESSAGES, { body: { message: 'oi' } }),
      401,
    );
    await app.expectDocumented([
      ['GET', SESSION],
      ['POST', MESSAGES],
    ]);
    const me = await stockUser(app);
    await ask(me, 'oi');
    expect((await me.call('DELETE', '/api/users/me')).status).toBe(200);
    expect(
      await prisma.chatSession.count({ where: { userId: me.userId } }),
    ).toBe(0);
  });
});
