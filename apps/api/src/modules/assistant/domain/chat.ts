export const HISTORY_LIMIT = 40;
export const LLM_HISTORY_LIMIT = 12;
export const NEW_CHAT_TITLE = 'Nova conversa';

export type ChatRole = 'user' | 'assistant' | 'system';
export type ChatPayload = Readonly<Record<string, unknown>>;

export interface ChatScope {
  readonly userId: string;
  readonly householdId: string | null;
}

export interface ChatSession {
  readonly id: string;
  readonly title: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ChatReply {
  readonly content: string;
  readonly payload: ChatPayload;
}

export interface ChatMessage extends ChatReply {
  readonly id: string;
  readonly role: ChatRole;
  readonly createdAt: Date;
}

export function titleFrom(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return NEW_CHAT_TITLE;
  const chars = Array.from(clean);
  return chars.length > 60 ? `${chars.slice(0, 60).join('')}…` : clean;
}

/** A primeira mensagem dá nome à conversa. */
export const needsTitle = (session: ChatSession) =>
  !session.title || session.title === NEW_CHAT_TITLE;

export abstract class AssistantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class ChatNotFoundError extends AssistantError {
  constructor() {
    super('Conversa não encontrada');
  }
}

export class InvalidChatCursorError extends AssistantError {
  constructor() {
    super('Cursor inválido');
  }
}
