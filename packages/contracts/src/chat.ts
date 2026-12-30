import { z } from 'zod';

export const ChatSessionQuerySchema = z.object({
  /** Busca mensagens anteriores às já recebidas. */
  cursor: z.string().min(1).max(2000).optional(),
});
export type ChatSessionQuery = z.infer<typeof ChatSessionQuerySchema>;

export const ChatMessageRequestSchema = z.object({
  message: z.string().trim().min(1, 'Informe uma mensagem').max(2000),
  sessionId: z.guid().nullable().optional(),
});
export type ChatMessageRequest = z.infer<typeof ChatMessageRequestSchema>;

export const ChatSessionSchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ChatSession = z.infer<typeof ChatSessionSchema>;

export const ChatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string(),
  /** Dados da resposta, que variam com a ferramenta usada. */
  payload: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const ChatSessionResponseSchema = z.object({
  session: ChatSessionSchema,
  messages: z.array(ChatMessageSchema),
  nextCursor: z.string().nullable(),
});
export type ChatSessionResponse = z.infer<typeof ChatSessionResponseSchema>;

export const ChatMessageResponseSchema = ChatSessionResponseSchema.extend({
  reply: ChatMessageSchema,
  userMessage: ChatMessageSchema,
});
export type ChatMessageResponse = z.infer<typeof ChatMessageResponseSchema>;
