import {
  ChatNotFoundError,
  HISTORY_LIMIT,
  LLM_HISTORY_LIMIT,
  needsTitle,
  titleFrom,
  type ChatMessage,
  type ChatReply,
  type ChatScope,
} from '../../domain/chat.js';
import {
  buildContext,
  emptyContext,
  type ChatContext,
} from '../../domain/context.js';
import { inferTool, type ToolCall } from '../../domain/intent.js';
import { answer, toolError } from '../../domain/proposals.js';
import { reasonOf, type AssistantLogger } from '../ports/assistant-logger.js';
import type {
  ChatExchange,
  ChatPage,
  ChatRepository,
} from '../ports/chat-repository.js';
import type { HomeData } from '../ports/home-data.js';
import {
  LlmError,
  type LlmProvider,
  type LlmTurn,
} from '../ports/llm-provider.js';
import type { AssistantTool } from '../tools/assistant-tool.js';

type Choice =
  { parser: string; call: ToolCall } | { parser: string; reply: ChatReply };

const turns = (messages: ChatMessage[]): LlmTurn[] =>
  messages.flatMap(({ role, content }) =>
    role === 'system' ? [] : [{ role, content }],
  );

export class SendChatMessage {
  private readonly tools: Map<string, AssistantTool>;

  constructor(
    private readonly chats: ChatRepository,
    private readonly home: HomeData,
    private readonly llm: LlmProvider | null,
    tools: readonly AssistantTool[],
    private readonly logger: AssistantLogger,
  ) {
    this.tools = new Map(tools.map((t) => [t.definition.name, t]));
  }

  async execute(
    scope: ChatScope,
    input: { message: string; sessionId?: string | null },
  ): Promise<ChatExchange & ChatPage> {
    const message = input.message.trim();
    const session = input.sessionId
      ? await this.chats.find(scope.userId, input.sessionId)
      : await this.chats.current(scope.userId, titleFrom(message));
    if (!session) throw new ChatNotFoundError();

    const [history, context] = await Promise.all([
      this.llm
        ? this.chats.messages(session.id, LLM_HISTORY_LIMIT)
        : { messages: [] },
      this.loadContext(scope),
    ]);
    const choice = await this.choose(context, turns(history.messages), message);
    const result =
      'reply' in choice
        ? choice.reply
        : await this.run(choice.call, { scope, message, context });
    const reply: ChatReply = {
      content: result.content,
      payload: {
        ...result.payload,
        parser: choice.parser,
        contextStats: context.stats,
      },
    };

    const exchange = await this.chats.append(session.id, {
      question: message,
      reply,
      title: needsTitle(session) ? titleFrom(message) : null,
    });
    this.logger.replied({
      userId: scope.userId,
      tool: String(reply.payload.tool),
      parser: choice.parser,
    });
    const page = await this.chats.messages(session.id, HISTORY_LIMIT);
    return { ...exchange, ...page };
  }

  private async loadContext(scope: ChatScope): Promise<ChatContext> {
    try {
      const [products, pending, spending, tips] = await Promise.all([
        this.home.products(scope),
        this.home.pendingItems(scope).catch(() => []),
        this.home.spending(scope).catch(() => null),
        this.home.tips(scope).catch(() => null),
      ]);
      return buildContext({ products, pending, spending, tips });
    } catch (error) {
      this.logger.toolFailed({ tool: 'context', reason: reasonOf(error) });
      return emptyContext();
    }
  }

  private async choose(
    context: ChatContext,
    history: LlmTurn[],
    message: string,
  ): Promise<Choice> {
    const fallback = (): Choice => ({
      parser: 'tools_heuristic',
      call: inferTool(message),
    });
    if (!this.llm) return fallback();
    try {
      const { toolCall, text } = await this.llm.complete({
        context: context.text,
        history,
        message,
        tools: [...this.tools.values()].map((t) => t.definition),
      });
      if (toolCall && this.tools.has(toolCall.name)) {
        return { parser: 'tools_gemini', call: toolCall };
      }
      if (!toolCall && text) return { parser: 'gemini', reply: answer(text) };
      this.logger.llmFallback({ reason: toolCall ? 'unknown_tool' : 'empty' });
    } catch (error) {
      this.logger.llmFallback({
        reason: error instanceof LlmError ? error.code : reasonOf(error),
      });
    }
    return fallback();
  }

  private async run(
    call: ToolCall,
    input: { scope: ChatScope; message: string; context: ChatContext },
  ): Promise<ChatReply> {
    const tool = this.tools.get(call.name);
    if (!tool) {
      return toolError(call.name, 'unknown_tool', 'Não reconheci essa ação.');
    }
    try {
      return await tool.run({ ...input, args: call.args });
    } catch (error) {
      this.logger.toolFailed({ tool: call.name, reason: reasonOf(error) });
      const { code, content, statusCode } = tool.failure;
      return toolError(
        call.name,
        code,
        content,
        statusCode ? { statusCode } : {},
      );
    }
  }
}
