import {
  ChatMessageResponseSchema,
  ChatSessionResponseSchema,
  type ChatMessageRequest,
} from '@estoque/contracts';
import { api } from '../../../shared/api-client';

/** Sessão atual + histórico curto. */
export const getChatSession = () =>
  api.get('/api/chat/session', ChatSessionResponseSchema);

export const postChatMessage = (payload: ChatMessageRequest) =>
  api.post('/api/chat/messages', ChatMessageResponseSchema, payload);
