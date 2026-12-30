import type { ChatReply, ChatScope } from '../../domain/chat.js';
import type { ChatContext } from '../../domain/context.js';
import type { ToolArgs } from '../../domain/intent.js';
import type { ToolDefinition } from '../ports/llm-provider.js';

export interface ToolInput {
  scope: ChatScope;
  args: ToolArgs;
  /** Mensagem original da pessoa. */
  message: string;
  context: ChatContext;
}

export interface AssistantTool {
  readonly definition: ToolDefinition;
  /** Resposta segura para falhas internas. */
  readonly failure: { code: string; content: string; statusCode?: number };
  run(input: ToolInput): Promise<ChatReply>;
}
export const ASSISTANT_TOOLS = Symbol('ASSISTANT_TOOLS');

export const requiredText = (key: string, description: string) => ({
  type: 'object',
  properties: { [key]: { type: 'string', description } },
  required: [key],
});
