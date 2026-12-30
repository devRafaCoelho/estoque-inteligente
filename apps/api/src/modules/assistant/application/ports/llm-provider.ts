import type { ToolCall, ToolName } from '../../domain/intent.js';

export interface ToolDefinition {
  readonly name: ToolName;
  readonly description: string;
  readonly parameters: Record<string, unknown>;
}

export interface LlmTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmRequest {
  context: string;
  history: LlmTurn[];
  message: string;
  tools: readonly ToolDefinition[];
}

export interface LlmOutput {
  toolCall: ToolCall | null;
  text: string;
}

/** Falha do provedor, identificada só por um código. */
export class LlmError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'LlmError';
  }
}

export interface LlmProvider {
  complete(request: LlmRequest): Promise<LlmOutput>;
}
/** `null` quando não há modelo configurado. */
export const LLM_PROVIDER = Symbol('LLM_PROVIDER');
