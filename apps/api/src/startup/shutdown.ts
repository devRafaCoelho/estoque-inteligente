import type { Server } from 'node:http';
import type { AppLogger } from '../shared/logging/logger.js';

export interface ShutdownOptions {
  http: Server;
  closeApps(): Promise<void>;
  /** Último passo, depois do log final; falhas são ignoradas. */
  flush?: () => Promise<void>;
  logger: AppLogger;
  /** Tempo máximo de espera pelas requisições em andamento. */
  timeoutMs?: number;
  /** Tempo máximo para fechar as conexões com o banco. */
  closeTimeoutMs?: number;
  exit?: (code: number) => void;
}

/** Resolve `false` se o prazo acabar antes da promessa. */
async function within(promise: Promise<unknown>, ms: number) {
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
  });
  try {
    return await Promise.race([promise.then(() => true), expired]);
  } finally {
    clearTimeout(timer);
  }
}

/** Cria o encerramento gracioso. Chamadas repetidas reaproveitam a primeira. */
export function createShutdown({
  http,
  closeApps,
  flush,
  logger,
  timeoutMs = 20_000,
  closeTimeoutMs = 3_000,
  exit = (code) => process.exit(code),
}: ShutdownOptions): (signal: string) => Promise<void> {
  async function run(signal: string) {
    logger.info({ signal }, 'Iniciando o desligamento');
    const closed = new Promise((resolve) => http.close(resolve));
    // Conexões keep-alive ficam ociosas quando a resposta termina.
    http.closeIdleConnections();
    const sweep = setInterval(() => http.closeIdleConnections(), 100);
    const drained = await within(closed, timeoutMs);
    clearInterval(sweep);
    if (!drained) {
      logger.warn('Prazo esgotado; encerrando as conexões restantes');
      http.closeAllConnections();
    }

    let code = 0;
    try {
      if (!(await within(closeApps(), closeTimeoutMs))) {
        logger.warn('Prazo esgotado ao fechar as conexões com o banco');
      }
    } catch (error) {
      logger.error({ err: error }, 'Falha ao fechar as conexões com o banco');
      code = 1;
    }
    logger.info({ code }, 'Desligamento concluído');
    if (flush) await within(flush(), closeTimeoutMs).catch(() => false);
    exit(code);
  }

  let running: Promise<void> | undefined;
  return (signal) => (running ??= run(signal));
}
