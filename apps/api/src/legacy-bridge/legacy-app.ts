import type { RequestListener } from 'node:http';
import type { LegacyChatQueries } from './chat-queries.js';
import type {
  LegacyIntakeDrafts,
  LegacyStockOutDrafts,
} from './intake-drafts.js';
import type { AppLogger } from '../shared/logging/logger.js';

export interface LegacyApp {
  handle: RequestListener;
  /** Aquece a conexão e os serviços externos. Nunca rejeita. */
  warmUp(): Promise<void>;
  close(): Promise<void>;
  /** Liga o assistente legado aos rascunhos de `inventory` (ADR-0025). */
  useIntakeDrafts?(drafts: LegacyIntakeDrafts): void;
  useStockOutDrafts?(drafts: LegacyStockOutDrafts): void;
  /** Liga o assistente legado às leituras dos módulos novos (ADR-0029). */
  useChatQueries?(queries: LegacyChatQueries): void;
}

let stockAlerts: ((userId: string) => Promise<void>) | undefined;

/** Aciona o monitor de estoque do legado, se ele estiver carregado. */
export async function evaluateLegacyStockAlerts(userId: string): Promise<void> {
  await stockAlerts?.(userId);
}

/**
 * Carrega o legado, que lê e valida as próprias variáveis neste momento.
 * Chamar só depois de `loadConfig()`.
 */
export async function loadLegacyApp(): Promise<LegacyApp> {
  const { default: legacy } =
    await import('@estoque/legacy-api/src/embedded.js');
  stockAlerts = (userId) => legacy.evaluateStockAlerts(userId);
  let closing: Promise<void> | undefined;
  return {
    handle: legacy.app,
    warmUp: () => legacy.warmUp(),
    useIntakeDrafts: (drafts) => legacy.useIntakeDrafts(drafts),
    useStockOutDrafts: (drafts) => legacy.useStockOutDrafts(drafts),
    useChatQueries: (queries) => legacy.useChatQueries(queries),
    close: () => {
      stockAlerts = undefined;
      legacy.useIntakeDrafts(null);
      legacy.useStockOutDrafts(null);
      legacy.useChatQueries(null);
      return (closing ??= legacy.close());
    },
  };
}

/**
 * Mantém o comportamento do legado: registra falhas não tratadas e segue
 * no ar. Rever quando o legado for desligado.
 */
export function keepAliveOnUncaughtErrors(
  logger: AppLogger,
  target: NodeJS.EventEmitter = process,
): void {
  target.on('unhandledRejection', (reason: unknown) => {
    logger.error({ err: reason }, 'unhandledRejection');
  });
  target.on('uncaughtException', (error: Error) => {
    logger.error({ err: error }, 'uncaughtException');
  });
}
