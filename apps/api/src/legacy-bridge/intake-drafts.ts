import type { INestApplication } from '@nestjs/common';
import { IntakeDraftsFacade } from '../modules/inventory/adapters/in/intake-drafts.facade.js';
import { DomainErrorRegistry } from '../shared/errors/domain-error.registry.js';
import type { AppLogger } from '../shared/logging/logger.js';

export type LegacyDraftResult =
  | { intake: object }
  | { error: { message: string; status: number; details?: object } };

/** Cria, para o assistente legado, rascunhos pelo módulo `inventory`. */
export type LegacyIntakeDrafts = (
  userId: string,
  text: string,
) => Promise<LegacyDraftResult>;

export function intakeDraftsBridge(
  app: INestApplication,
  logger: AppLogger,
): LegacyIntakeDrafts {
  const facade = app.get(IntakeDraftsFacade);
  const errors = app.get(DomainErrorRegistry);
  return async (userId, text) => {
    try {
      return { intake: await facade.proposeFromChat(userId, text) };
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
          event: 'legacy_bridge.intake_draft_failed',
          error: error instanceof Error ? error.name : 'unknown',
        },
        'legacy_bridge.intake_draft_failed',
      );
      return {
        error: {
          message:
            'Não consegui montar a compra. Tente pela tela Entrada ou reformule os itens.',
          status: 500,
        },
      };
    }
  };
}
