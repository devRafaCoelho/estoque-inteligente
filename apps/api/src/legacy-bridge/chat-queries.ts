import type { INestApplication } from '@nestjs/common';
import { FinanceReader } from '../modules/finance/finance-reader.js';
import type { HouseholdScope } from '../shared/household-scope/household-scope.js';
import {
  HOUSEHOLD_SCOPE_RESOLVER,
  type HouseholdScopeResolver,
} from '../shared/household-scope/household-scope.resolver.js';
import type { AppLogger } from '../shared/logging/logger.js';

type LegacyPeriod = { year?: unknown; month?: unknown };

/** Leituras que o assistente legado obtém dos módulos novos (ADR-0029). */
export interface LegacyChatQueries {
  financeSummary(userId: string): Promise<object>;
  financeTips(userId: string, period?: LegacyPeriod): Promise<object>;
}

const param = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? value : undefined;

export function chatQueriesBridge(
  app: INestApplication,
  logger: AppLogger,
): LegacyChatQueries {
  const scopes = app.get<HouseholdScopeResolver>(HOUSEHOLD_SCOPE_RESOLVER);
  const finance = app.get(FinanceReader);

  const read =
    <A extends unknown[]>(
      fallback: string,
      query: (scope: HouseholdScope, ...args: A) => Promise<object>,
    ) =>
    async (userId: string, ...args: A): Promise<object> => {
      try {
        return await query(await scopes.resolve(userId), ...args);
      } catch (error) {
        // O legado mostra a mensagem ao usuário.
        logger.error(
          {
            event: 'legacy_bridge.chat_query_failed',
            error: error instanceof Error ? error.name : 'unknown',
          },
          'legacy_bridge.chat_query_failed',
        );
        throw new Error(fallback, { cause: error });
      }
    };

  const noFinance = 'Não consegui ler o financeiro agora.';
  return {
    financeSummary: read(noFinance, (scope) => finance.summary(scope)),
    financeTips: read(noFinance, (scope, period: LegacyPeriod = {}) =>
      finance.tips(scope, {
        year: param(period.year),
        month: param(period.month),
      }),
    ),
  };
}
