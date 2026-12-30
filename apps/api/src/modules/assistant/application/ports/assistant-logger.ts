/** Nunca registra o texto das mensagens. */
export interface AssistantLogger {
  replied(event: { userId: string; tool: string; parser: string }): void;
  llmFallback(event: { reason: string }): void;
  toolFailed(event: { tool: string; reason: string }): void;
}
export const ASSISTANT_LOGGER = Symbol('ASSISTANT_LOGGER');

export const reasonOf = (error: unknown) =>
  error instanceof Error ? error.name : 'unknown';
