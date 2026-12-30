import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  startContractApp,
  type ContractApp,
} from '../../../../../test/contract-client.js';
import { stockUser } from '../../../../../test/stock-flows.js';
import {
  CHAT_REPOSITORY,
  type ChatRepository,
} from '../../application/ports/chat-repository.js';
import {
  ChatNotFoundError,
  InvalidChatCursorError,
} from '../../domain/chat.js';

const exchange = (question: string, title: string | null = null) => ({
  question,
  title,
  reply: { content: `r:${question}`, payload: { type: 'answer' } },
});

describe('PrismaChatRepository', () => {
  let app: ContractApp;
  let repo: ChatRepository;
  const chat = async () => {
    const { userId } = await stockUser(app);
    return { userId, session: await repo.current(userId, 'Nova conversa') };
  };

  beforeAll(async () => {
    app = await startContractApp();
    repo = app.get<ChatRepository>(CHAT_REPOSITORY);
  });
  afterAll(() => app.close());

  it('creates one chat under parallel openings [CA-01]', async () => {
    const { userId } = await stockUser(app);
    const all = await Promise.all(
      [1, 2, 3, 4, 5].map(() => repo.current(userId, 'Nova conversa')),
    );
    expect(new Set(all.map((s) => s.id)).size).toBe(1);
  });

  it('isolates chats between people [CA-02]', async () => {
    const a = await chat();
    const b = await chat();
    expect(await repo.find(a.userId, a.session.id)).toEqual(a.session);
    expect(await repo.find(b.userId, a.session.id)).toBeNull();
    expect(await repo.find(a.userId, 'nope')).toBeNull();
  });

  it('keeps parallel exchanges in order [CA-02]', async () => {
    const { session } = await chat();
    const first = await repo.append(session.id, exchange('q0', 'Título'));
    expect(first.session.title).toBe('Título');
    expect(first.userMessage).toMatchObject({ role: 'user', payload: {} });
    expect(first.reply.payload).toEqual({ type: 'answer' });
    await Promise.all(
      ['q1', 'q2', 'q3'].map((q) => repo.append(session.id, exchange(q))),
    );
    const { messages } = await repo.messages(session.id, 40);
    expect(messages).toHaveLength(8);
    for (let i = 0; i < 8; i += 2) {
      expect(messages[i + 1]?.content).toBe(`r:${messages[i]?.content}`);
    }
  });

  it('pages backwards through microseconds [CA-02]', async () => {
    const { session } = await chat();
    await app.sql(
      `INSERT INTO chat_messages (session_id, role, content, created_at)
       SELECT $1, 'user', g::text, '2026-01-01T00:00:00.000001Z'::timestamptz + g * interval '1 microsecond'
       FROM generate_series(1, 5) g`,
      [session.id],
    );
    const seen: string[] = [];
    let cursor: string | undefined;
    let last: string | undefined;
    do {
      const page = await repo.messages(session.id, 2, cursor);
      seen.unshift(...page.messages.map((m) => m.content));
      cursor = page.nextCursor ?? undefined;
      last ??= cursor;
    } while (cursor);
    expect(seen).toEqual(['1', '2', '3', '4', '5']);
    const other = await chat();
    await expect(repo.messages(other.session.id, 2, last)).rejects.toThrow(
      InvalidChatCursorError,
    );
    await expect(repo.messages(session.id, 2, 'bad')).rejects.toThrow(
      InvalidChatCursorError,
    );
  });

  it('deletes chats and refuses to append afterwards [CA-09]', async () => {
    const { userId, session } = await chat();
    await repo.append(session.id, exchange('q'));
    await repo.deleteAll(userId);
    expect(await repo.find(userId, session.id)).toBeNull();
    await expect(repo.append(session.id, exchange('q'))).rejects.toThrow(
      ChatNotFoundError,
    );
  });
});
