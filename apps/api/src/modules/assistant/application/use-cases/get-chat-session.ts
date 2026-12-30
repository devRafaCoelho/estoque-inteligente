import {
  HISTORY_LIMIT,
  NEW_CHAT_TITLE,
  type ChatSession,
} from '../../domain/chat.js';
import type { ChatPage, ChatRepository } from '../ports/chat-repository.js';

export interface ChatView extends ChatPage {
  session: ChatSession;
}

export class GetChatSession {
  constructor(private readonly chats: ChatRepository) {}

  async execute(userId: string, cursor?: string): Promise<ChatView> {
    const session = await this.chats.current(userId, NEW_CHAT_TITLE);
    const page = await this.chats.messages(session.id, HISTORY_LIMIT, cursor);
    return { session, ...page };
  }
}
