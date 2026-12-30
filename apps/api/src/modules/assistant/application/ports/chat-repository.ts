import type { ChatMessage, ChatReply, ChatSession } from '../../domain/chat.js';

export interface ChatPage {
  /** Em ordem cronológica. */
  messages: ChatMessage[];
  /** Leva às mensagens anteriores. */
  nextCursor: string | null;
}

export interface ChatExchange {
  session: ChatSession;
  userMessage: ChatMessage;
  reply: ChatMessage;
}

/** Conversas são pessoais. */
export interface ChatRepository {
  /** Conversa mais recente, criada se não houver nenhuma. */
  current(userId: string, title: string): Promise<ChatSession>;
  find(userId: string, id: string): Promise<ChatSession | null>;
  messages(
    sessionId: string,
    limit: number,
    cursor?: string,
  ): Promise<ChatPage>;
  /** Grava pergunta e resposta juntas. Falha se a conversa sumiu. */
  append(
    sessionId: string,
    exchange: { question: string; reply: ChatReply; title: string | null },
  ): Promise<ChatExchange>;
  deleteAll(userId: string): Promise<void>;
}
export const CHAT_REPOSITORY = Symbol('CHAT_REPOSITORY');
