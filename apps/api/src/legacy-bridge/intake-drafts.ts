import type { INestApplication } from '@nestjs/common';
import { IntakeDraftsFacade } from '../modules/inventory/adapters/in/intake-drafts.facade.js';
import { DomainErrorRegistry } from '../shared/errors/domain-error.registry.js';
import type { AppLogger } from '../shared/logging/logger.js';

type LegacyDraftError = {
  error: { message: string; status: number; details?: object };
};
export type LegacyDraftResult = { intake: object } | LegacyDraftError;
export type LegacyStockOutResult = { stockOut: object } | LegacyDraftError;

/** Cria, para o assistente legado, rascunhos pelo módulo `inventory`. */
export type LegacyIntakeDrafts = (
  userId: string,
  text: string,
) => Promise<LegacyDraftResult>;
export type LegacyStockOutDrafts = (
  userId: string,
  text: string,
) => Promise<LegacyStockOutResult>;

function guarded<T>(
  app: INestApplication,
  logger: AppLogger,
  fallback: { event: string; message: string },
  draft: (
    facade: IntakeDraftsFacade,
    userId: string,
    text: string,
  ) => Promise<T>,
) {
  const facade = app.get(IntakeDraftsFacade);
  const errors = app.get(DomainErrorRegistry);
  return async (
    userId: string,
    text: string,
  ): Promise<T | LegacyDraftError> => {
    try {
      return await draft(facade, userId, text);
    } catch (error) {
      const problem = errors.resolve(error);
      if (problem?.detail) {
        return {
          error: {
            message: problem.detail,
            status: problem.status,
            details: problem.details,
          },
        };
      }
      // O legado mostra e registra a mensagem; detalhes internos ficam aqui.
      logger.error(
        {
          event: fallback.event,
          error: error instanceof Error ? error.name : 'unknown',
        },
        fallback.event,
      );
      return { error: { message: fallback.message, status: 500 } };
    }
  };
}

export function intakeDraftsBridge(
  app: INestApplication,
  logger: AppLogger,
): LegacyIntakeDrafts {
  return guarded(
    app,
    logger,
    {
      event: 'legacy_bridge.intake_draft_failed',
      message:
        'Não consegui montar a compra. Tente pela tela Entrada ou reformule os itens.',
    },
    async (facade, userId, text) => ({
      intake: await facade.proposeFromChat(userId, text),
    }),
  );
}

export function stockOutDraftsBridge(
  app: INestApplication,
  logger: AppLogger,
): LegacyStockOutDrafts {
  return guarded(
    app,
    logger,
    {
      event: 'legacy_bridge.stock_out_draft_failed',
      message:
        'Não consegui montar a baixa. Tente pela tela Baixa ou reformule os itens.',
    },
    async (facade, userId, text) => ({
      stockOut: await facade.proposeStockOutFromChat(userId, text),
    }),
  );
}
