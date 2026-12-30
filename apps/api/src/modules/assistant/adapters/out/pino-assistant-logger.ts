import type { EventLogger } from '../../../../shared/logging/logger.js';
import type { AssistantLogger } from '../../application/ports/assistant-logger.js';

type Event<K extends keyof AssistantLogger> = Parameters<AssistantLogger[K]>[0];

export class PinoAssistantLogger implements AssistantLogger {
  constructor(private readonly logger: EventLogger) {}

  replied(fields: Event<'replied'>) {
    this.write('info', 'assistant.replied', fields);
  }
  llmFallback(fields: Event<'llmFallback'>) {
    this.write('warn', 'assistant.llm_fallback', fields);
  }
  toolFailed(fields: Event<'toolFailed'>) {
    this.write('warn', 'assistant.tool_failed', fields);
  }

  private write(level: 'info' | 'warn', event: string, fields: object) {
    this.logger[level]({ event, ...fields }, event);
  }
}
