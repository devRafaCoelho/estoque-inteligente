import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ChatNotFoundError,
  titleFrom,
  type ChatMessage,
  type ChatSession,
} from '../domain/chat.js';
import {
  answerFromContext,
  buildContext,
  findProduct,
  type HomeProduct,
  type Tip,
} from '../domain/context.js';
import { inferTool, periodArg, textArg } from '../domain/intent.js';
import {
  financeTip,
  intakeProposal,
  listProposal,
  stockOutProposal,
  type Draft,
} from '../domain/proposals.js';
import type { ChatRepository } from './ports/chat-repository.js';
import { ProposalRejected } from './ports/draft-proposals.js';
import type { HomeData } from './ports/home-data.js';
import { LlmError, type LlmOutput } from './ports/llm-provider.js';
import { assistantTools } from './tools/index.js';
import { GetChatSession } from './use-cases/get-chat-session.js';
import { SendChatMessage } from './use-cases/send-chat-message.js';

const scope = { userId: 'u1', householdId: 'h1' };
const now = new Date('2026-12-29T12:00:00Z');

const product = (over: Partial<HomeProduct> = {}): HomeProduct => ({
  id: 'p1',
  name: 'Arroz',
  quantity: 3,
  unit: 'kg',
  minQuantity: 1,
  status: 'ok',
  ...over,
});
const milk = product({
  id: 'p2',
  name: 'Leite integral',
  quantity: 0,
  unit: 'L',
  status: 'out',
});
const beans = product({ id: 'p3', name: 'Feijão', quantity: 1, status: 'low' });
const month = {
  total: 120.5,
  count: 2,
  previousTotal: 100,
  deltaPercent: 20.5,
  projectedTotal: 130,
};
const spending = { month, byCategory: [{ category: 'Grãos', total: 50 }] };
const tip = (over: Partial<Tip> = {}): Tip => ({
  id: 't1',
  severity: 'info',
  message: 'Gaste menos.',
  source: null,
  category: null,
  ...over,
});
const draft: Draft = {
  id: 'd1',
  status: 'draft',
  source: 'chat',
  items: [{ name: 'Arroz', quantity: 2, unit: 'kg', confidence: 0.9 }],
};

class FakeChats implements ChatRepository {
  session: ChatSession | null = null;
  stored: ChatMessage[] = [];

  async current(_userId: string, title: string) {
    this.session ??= { id: 's1', title, createdAt: now, updatedAt: now };
    return this.session;
  }
  async find(userId: string, id: string) {
    return userId === scope.userId && this.session?.id === id
      ? this.session
      : null;
  }
  async messages(_id: string, limit: number) {
    return { messages: this.stored.slice(-limit), nextCursor: null };
  }
  async append(_id: string, e: Parameters<ChatRepository['append']>[1]) {
    if (!this.session) throw new ChatNotFoundError();
    this.session = { ...this.session, title: e.title ?? this.session.title };
    const add = (m: Omit<ChatMessage, 'id' | 'createdAt'>) => {
      const full = { ...m, id: `m${this.stored.length}`, createdAt: now };
      this.stored.push(full);
      return full;
    };
    return {
      session: this.session,
      userMessage: add({ role: 'user', content: e.question, payload: {} }),
      reply: add({ role: 'assistant', ...e.reply }),
    };
  }
  async deleteAll() {
    this.session = null;
  }
}

function setup(output?: LlmOutput | Error) {
  const chats = new FakeChats();
  const home = {
    products: vi.fn(async () => [product(), milk, beans]),
    pendingItems: vi.fn(async () => [
      { name: 'Café', quantity: 1, unit: 'un' },
    ]),
    listPreview: vi.fn(async () => ({
      suggestions: [{ name: 'Leite integral', quantity: 2, unit: 'L' }],
      pendingCount: 1,
      pendingNames: ['Café'],
    })),
    spending: vi.fn(async () => spending),
    tips: vi.fn<HomeData['tips']>(async () => [tip()]),
  };
  const drafts = {
    intake: vi.fn(async () => draft),
    stockOut: vi.fn(async () => draft),
  };
  const logger = {
    replied: vi.fn(),
    llmFallback: vi.fn(),
    toolFailed: vi.fn(),
  };
  const llm = {
    complete: vi.fn(async () => {
      if (!output || output instanceof Error) throw output ?? new Error();
      return output;
    }),
  };
  const send = new SendChatMessage(
    chats,
    home,
    output ? llm : null,
    assistantTools(home, drafts),
    logger,
  );
  const ask = async (message: string) =>
    (await send.execute(scope, { message })).reply;
  return { chats, home, drafts, logger, llm, send, ask };
}

describe('chat rules', () => {
  it('derives a short title', () => {
    expect(titleFrom('  oi   tudo ')).toBe('oi tudo');
    expect(titleFrom(' ')).toBe('Nova conversa');
    expect(titleFrom('a'.repeat(70))).toBe(`${'a'.repeat(60)}…`);
  });

  it.each([
    ['dê baixa em 1 leite', 'propose_stock_out'],
    ['o que eu preciso comprar?', 'propose_shopping_list'],
    ['sugestões para hoje', 'propose_shopping_list'],
    ['comprei 2kg de arroz', 'propose_intake'],
    ['quanto gastei?', 'finance_tip'],
    ['resumo financeiro', 'finance_tip'],
    ['quanto de arroz eu tenho?', 'answer'],
  ])('infers the tool for "%s"', (message, name) => {
    expect(inferTool(message).name).toBe(name);
  });

  it('ignores malformed arguments', () => {
    expect(textArg({ text: 3 }, 'text', 'orig')).toBe('orig');
    expect(textArg({ text: ' x ' }, 'text', 'orig')).toBe('x');
    expect(periodArg({ year: {} }, 'year')).toBeUndefined();
    expect(periodArg({ year: 2026 }, 'year')).toBe(2026);
  });
});

describe('context', () => {
  const context = buildContext({
    products: [product(), milk, beans],
    pending: [{ name: 'Café', quantity: null, unit: 'un' }],
    spending,
    tips: [tip()],
  });

  it('puts critical products first', () => {
    expect(context.stats).toEqual({ ok: 1, low: 1, out: 1, total: 3 });
    expect(context.text.indexOf('Leite')).toBeLessThan(
      context.text.indexOf('Arroz'),
    );
    expect(context.text).toContain('- Grãos: R$ 50,00');
    const many = buildContext({
      products: Array.from({ length: 42 }, () => product()),
      pending: [],
      spending: null,
      tips: null,
    });
    expect(many.text).toContain('+2 produtos omitidos');
  });

  it('finds the mentioned product', () => {
    const all = [product(), milk, beans];
    expect(findProduct('tem feijao?', all)).toBe(beans);
    expect(findProduct('cadê o leite', all)).toBe(milk);
    expect(findProduct('quanto de arr eu tenho?', all)).toBe(all[0]);
    expect(findProduct('', all)).toBeNull();
  });

  it.each([
    ['quanto de arroz eu tenho?', 'Você tem 3 kg de Arroz no estoque (ok).'],
    ['leite integral', 'Você está sem Leite integral no estoque (0 L).'],
    ['feijão', 'estoque baixo (mínimo 1 kg)'],
    ['quanto gastei?', 'R$ 120,50 em 2 compra(s)'],
    ['e a lista?', 'Na lista pendente: Café.'],
    ['o que está acabando?', '1 zerado(s): Leite integral; 1 baixo(s): Feijão'],
    ['oi', 'O que você quer saber?'],
  ])('answers "%s" [CA-03]', (question, expected) => {
    expect(answerFromContext(question, context)).toContain(expected);
  });

  it('answers with an empty home', () => {
    const empty = buildContext({
      products: [],
      pending: [],
      spending: null,
      tips: null,
    });
    expect(answerFromContext('lista', empty)).toContain('não tem itens');
    expect(answerFromContext('estoque', empty)).toContain('em dia');
    expect(answerFromContext('oi', empty)).toContain('ou da lista de compras.');
  });
});

describe('proposals', () => {
  it('flags low confidence intake items [CA-04]', () => {
    const items = Array.from({ length: 6 }, () => ({
      name: 'Sal',
      quantity: 1,
      unit: 'un',
      confidence: 0.5,
    }));
    const reply = intakeProposal({ ...draft, items });
    expect(reply.content).toContain('e mais 1 item');
    expect(reply.content).toContain('6 itens com baixa confiança');
    expect(reply.payload).toMatchObject({
      hasLowConfidenceItems: true,
      lowConfidenceCount: 6,
    });
    expect(intakeProposal({ ...draft, items: [] }).content).toContain(
      'não há itens',
    );
    expect(stockOutProposal({ ...draft, items: [] }).content).toContain(
      'não há itens',
    );
  });

  it('describes lists without suggestions [CA-05]', () => {
    const base = { suggestions: [], pendingCount: 0, pendingNames: [] };
    expect(listProposal(base).payload.requiresSave).toBe(false);
    expect(
      listProposal({ ...base, pendingCount: 1, pendingNames: ['Sal'] }).content,
    ).toContain('1 pendente: Sal');
  });

  it('prefers consumption tips [CA-05]', () => {
    const reply = financeTip(month, [
      tip(),
      tip({ source: 'consumption', message: 'Consuma antes.' }),
    ]);
    expect(reply.content).toContain('(+20.5%)');
    expect(reply.content).toContain('Consuma antes.');
  });
});

describe('SendChatMessage', () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it('stores question and reply and titles the chat [CA-02]', async () => {
    const { session } = await new GetChatSession(t.chats).execute('u1');
    const result = await t.send.execute(scope, {
      message: ' quanto de arroz eu tenho? ',
      sessionId: session.id,
    });
    expect(result.session.title).toBe('quanto de arroz eu tenho?');
    expect(result.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    expect(result.reply.content).toContain('3 kg');
    expect(result.reply.payload).toEqual({
      type: 'answer',
      tool: 'answer',
      parser: 'tools_heuristic',
      contextStats: { ok: 1, low: 1, out: 1, total: 3 },
    });
    await expect(
      t.send.execute(
        { userId: 'u2', householdId: null },
        { message: 'oi', sessionId: session.id },
      ),
    ).rejects.toBeInstanceOf(ChatNotFoundError);
  });

  it('proposes drafts without confirming [CA-04]', async () => {
    const intake = await t.ask('comprei 2kg de arroz');
    expect(t.drafts.intake).toHaveBeenCalledWith('u1', 'comprei 2kg de arroz');
    expect(intake.payload).toMatchObject({
      type: 'intake_draft',
      path: '/entrada/d1/preview',
      source: 'chat',
    });
    const out = await t.ask('usei 1 arroz');
    expect(out.payload).toMatchObject({
      type: 'stock_out_draft',
      stockOutId: 'd1',
    });
  });

  it('suggests list items and reuses finance data [CA-05]', async () => {
    expect((await t.ask('monte a lista')).payload).toMatchObject({
      type: 'shopping_list_proposal',
      requiresSave: true,
      itemNames: ['Leite integral'],
    });
    t.home.tips.mockClear();
    expect((await t.ask('quanto gastei?')).payload).toMatchObject({
      type: 'finance_tip',
      month,
    });
    expect(t.home.tips).toHaveBeenCalledTimes(1);
  });

  it('runs the tool chosen by the model [CA-06]', async () => {
    t = setup({
      toolCall: { name: 'finance_tip', args: { year: 2026, month: 11 } },
      text: '',
    });
    await t.ask('oi');
    const reply = await t.ask('e antes?');
    expect(reply.payload.parser).toBe('tools_gemini');
    expect(t.home.tips).toHaveBeenCalledWith(scope, { year: 2026, month: 11 });
    expect(t.llm.complete).toHaveBeenLastCalledWith(
      expect.objectContaining({
        message: 'e antes?',
        history: [
          { role: 'user', content: 'oi' },
          expect.objectContaining({ role: 'assistant' }),
        ],
      }),
    );
  });

  it('accepts plain text from the model [CA-06]', async () => {
    t = setup({ toolCall: null, text: 'Olá!' });
    expect(await t.ask('oi')).toMatchObject({
      content: 'Olá!',
      payload: { parser: 'gemini', tool: 'answer' },
    });
  });

  it.each<[LlmOutput | Error, string]>([
    [new LlmError('timeout'), 'timeout'],
    [new TypeError('x'), 'TypeError'],
    [{ toolCall: null, text: '' }, 'empty'],
    [{ toolCall: { name: 'drop_all', args: {} }, text: '' }, 'unknown_tool'],
  ])('falls back to fixed rules [CA-06]', async (output, reason) => {
    t = setup(output);
    expect((await t.ask('quanto de arroz?')).payload.parser).toBe(
      'tools_heuristic',
    );
    expect(t.logger.llmFallback).toHaveBeenCalledWith({ reason });
  });

  it('shows business errors [CA-08]', async () => {
    t.drafts.stockOut.mockRejectedValue(
      new ProposalRejected('Produto não encontrado', 422),
    );
    expect(await t.ask('usei 1 unicórnio')).toMatchObject({
      content: 'Produto não encontrado',
      payload: { error: 'parse_failed', statusCode: 422 },
    });
    t.drafts.intake.mockRejectedValue(new ProposalRejected('Sem IA', 503));
    expect((await t.ask('comprei sal')).payload.error).toBe('ai_unavailable');

    t = setup({
      toolCall: { name: 'propose_intake', args: { text: 'a' } },
      text: '',
    });
    expect((await t.ask('comprei')).payload.error).toBe('text_required');
  });

  it('masks internal errors and keeps messages out of logs [CA-08]', async () => {
    t.drafts.stockOut.mockRejectedValue(new Error('db secret'));
    const reply = await t.ask('usei 1 segredo');
    expect(reply.content).not.toContain('secret');
    expect(reply.payload).toMatchObject({
      error: 'parse_failed',
      statusCode: 500,
    });
    t.home.tips.mockRejectedValue(new Error('db secret'));
    expect(await t.ask('quanto gastei?')).toMatchObject({
      content: 'Não consegui ler o financeiro agora.',
      payload: { error: 'finance_failed' },
    });
    t.home.products.mockRejectedValue(new Error('db secret'));
    expect((await t.ask('oi')).payload.contextStats).toMatchObject({
      total: 0,
    });
    expect(t.logger.toolFailed).toHaveBeenCalledTimes(3);
    const logs = JSON.stringify(
      Object.values(t.logger).map((f) => f.mock.calls),
    );
    expect(logs).not.toMatch(/segredo|secret/);
  });
});
