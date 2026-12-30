import {
  ChatMessageRequestSchema,
  ChatMessageResponseSchema,
  ChatSessionQuerySchema,
  ChatSessionResponseSchema,
  type ChatMessage as ChatMessageDto,
  type ChatMessageRequest,
  type ChatMessageResponse,
  type ChatSessionQuery,
  type ChatSessionResponse,
} from '@estoque/contracts';
import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../../../shared/auth/auth.decorators.js';
import {
  CurrentScope,
  Scoped,
} from '../../../../../shared/household-scope/household-scope.guard.js';
import type { HouseholdScope } from '../../../../../shared/household-scope/household-scope.js';
import { ContractResponse } from '../../../../../shared/openapi/openapi.js';
import { DailyLimit } from '../../../../../shared/rate-limit/rate-limit.guard.js';
import {
  GetChatSession,
  type ChatView,
} from '../../../application/use-cases/get-chat-session.js';
import { SendChatMessage } from '../../../application/use-cases/send-chat-message.js';
import type { ChatMessage } from '../../../domain/chat.js';

const toDto = (m: ChatMessage): ChatMessageDto => ({
  id: m.id,
  role: m.role,
  content: m.content,
  payload: { ...m.payload },
  createdAt: m.createdAt.toISOString(),
});

const toView = ({ session, messages, nextCursor }: ChatView) => ({
  session: {
    id: session.id,
    title: session.title || null,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  },
  messages: messages.map(toDto),
  nextCursor,
});

@ApiTags('chat')
@ApiBearerAuth()
@Controller('api/chat')
export class ChatController {
  constructor(
    private readonly getSession: GetChatSession,
    private readonly sendMessage: SendChatMessage,
  ) {}

  @Get('session')
  @ContractResponse(ChatSessionResponseSchema)
  async session(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: ChatSessionQuerySchema }) query: ChatSessionQuery,
  ): Promise<ChatSessionResponse> {
    return toView(await this.getSession.execute(user.id, query.cursor));
  }

  @Post('messages')
  @HttpCode(200)
  @DailyLimit('chat')
  @Scoped()
  @ContractResponse(ChatMessageResponseSchema)
  async send(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: ChatMessageRequestSchema }) body: ChatMessageRequest,
  ): Promise<ChatMessageResponse> {
    const result = await this.sendMessage.execute(scope, body);
    return {
      ...toView(result),
      reply: toDto(result.reply),
      userMessage: toDto(result.userMessage),
    };
  }
}
