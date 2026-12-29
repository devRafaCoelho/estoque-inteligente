import type { RequestListener } from 'node:http';
import type { AppLogger } from '../shared/logging/logger.js';

export interface LegacyApp {
  handle: RequestListener;
  /** Aquece a conexão e os serviços externos. Nunca rejeita. */
  warmUp(): Promise<void>;
  close(): Promise<void>;
}

/**
 * Carrega o legado, que lê e valida as próprias variáveis neste momento.
 * Chamar só depois de `loadConfig()`.
 */
export async function loadLegacyApp(): Promise<LegacyApp> {
  const { default: legacy } =
    await import('@estoque/legacy-api/src/embedded.js');
  let closing: Promise<void> | undefined;
  return {
    handle: legacy.app,
    warmUp: () => legacy.warmUp(),
    close: () => (closing ??= legacy.close()),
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
