import { z } from 'zod';
import { Prisma } from '../../../../generated/prisma/client.js';
import type { TransactionRunner } from '../../../../shared/database/transaction-runner.js';
import { isUuid } from '../../../../shared/database/uuid.js';
import { decodeCursor, toPage } from '../../../../shared/pagination/cursor.js';
import type {
  ChatExchange,
  ChatPage,
  ChatRepository,
} from '../../application/ports/chat-repository.js';
import {
  ChatNotFoundError,
  InvalidChatCursorError,
  type ChatMessage,
  type ChatPayload,
  type ChatSession,
} from '../../domain/chat.js';

// A posição é a própria mensagem, para preservar os microssegundos do banco.
const PositionSchema = z.object({ id: z.string().refine(isUuid) });

const SESSION = { id: true, title: true, createdAt: true, updatedAt: true };
const MESSAGE = {
  id: true,
  role: true,
  content: true,
  payload: true,
  createdAt: true,
};

type Row = Omit<ChatMessage, 'payload'> & { payload: unknown };

const payloadOf = (value: unknown): ChatPayload =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as ChatPayload)
    : {};

const toMessage = (row: Row): ChatMessage => ({
  ...row,
  payload: payloadOf(row.payload),
});

export class PrismaChatRepository implements ChatRepository {
  constructor(private readonly db: TransactionRunner) {}

  async current(userId: string, title: string): Promise<ChatSession> {
    const found = await this.latest(userId);
    if (found) return found;
    return this.db.run(async () => {
      const key = `chat:${userId.toLowerCase()}`;
      await this.db.client
        .$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
      return (
        (await this.latest(userId)) ??
        this.db.client.chatSession.create({
          data: { userId, title },
          select: SESSION,
        })
      );
    });
  }

  private latest(userId: string): Promise<ChatSession | null> {
    return this.db.client.chatSession.findFirst({
      where: { userId },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      select: SESSION,
    });
  }

  async find(userId: string, id: string): Promise<ChatSession | null> {
    if (!isUuid(id)) return null;
    return this.db.client.chatSession.findFirst({
      where: { id, userId },
      select: SESSION,
    });
  }

  async messages(
    sessionId: string,
    limit: number,
    cursor?: string,
  ): Promise<ChatPage> {
    let before = Prisma.empty;
    if (cursor !== undefined) {
      const at = decodeCursor(cursor, PositionSchema);
      const known =
        at &&
        (await this.db.client.chatMessage.count({
          where: { id: at.id, sessionId },
        }));
      if (!at || !known) throw new InvalidChatCursorError();
      before = Prisma.sql`AND (created_at, id) < (
        SELECT created_at, id FROM chat_messages WHERE id = ${at.id}::uuid)`;
    }
    const rows = await this.db.client.$queryRaw<Row[]>`
      SELECT id::text AS id, role::text AS role, content, payload,
        created_at AS "createdAt"
      FROM chat_messages
      WHERE session_id = ${sessionId}::uuid ${before}
      ORDER BY created_at DESC, chat_messages.id DESC
      LIMIT ${limit + 1}`;
    const page = toPage(rows, limit, (row) => ({ id: row.id }));
    return {
      messages: page.items.map(toMessage).reverse(),
      nextCursor: page.nextCursor,
    };
  }

  append(
    sessionId: string,
    { question, reply, title }: Parameters<ChatRepository['append']>[1],
  ): Promise<ChatExchange> {
    return this.db.run(async () => {
      // O lock da conversa mantém trocas simultâneas em sequência.
      const locked = await this.db.client.$queryRaw<{ id: string }[]>`
        SELECT id::text AS id FROM chat_sessions
        WHERE id = ${sessionId}::uuid FOR UPDATE`;
      if (!locked.length) throw new ChatNotFoundError();
      // Lido depois do lock, para enxergar a troca que acabou de terminar.
      const last = await this.db.client.chatMessage.findFirst({
        where: { sessionId },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      const start = Math.max(Date.now(), (last?.createdAt.getTime() ?? 0) + 1);
      const askedAt = new Date(start);
      const repliedAt = new Date(start + 1);
      const session = await this.db.client.chatSession.update({
        where: { id: sessionId },
        data: { updatedAt: repliedAt, ...(title ? { title } : {}) },
        select: SESSION,
      });
      const userMessage = await this.db.client.chatMessage.create({
        data: {
          sessionId,
          role: 'user',
          content: question,
          createdAt: askedAt,
        },
        select: MESSAGE,
      });
      const answer = await this.db.client.chatMessage.create({
        data: {
          sessionId,
          role: 'assistant',
          content: reply.content,
          payload: reply.payload as Prisma.InputJsonObject,
          createdAt: repliedAt,
        },
        select: MESSAGE,
      });
      return {
        session,
        userMessage: toMessage(userMessage),
        reply: toMessage(answer),
      };
    });
  }

  async deleteAll(userId: string): Promise<void> {
    await this.db.client.chatSession.deleteMany({ where: { userId } });
  }
}
