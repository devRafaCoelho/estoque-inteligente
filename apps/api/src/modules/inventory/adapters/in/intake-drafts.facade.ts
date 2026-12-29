import type { Intake, StockOut } from '@estoque/contracts';
import type { HouseholdScopeResolver } from '../../../../shared/household-scope/household-scope.resolver.js';
import type { ParseIntakeText } from '../../application/use-cases/parse-intake-text.js';
import type { ParseStockOutText } from '../../application/use-cases/parse-stock-out-text.js';
import { toIntakeDto } from './http/intake.mapper.js';
import { toStockOutDto } from './http/stock-out.mapper.js';

/** Entrada pública para outros módulos criarem rascunhos. */
export class IntakeDraftsFacade {
  constructor(
    private readonly scopes: HouseholdScopeResolver,
    private readonly parseText: ParseIntakeText,
    private readonly parseStockOut: ParseStockOutText,
  ) {}

  async proposeFromChat(userId: string, text: string): Promise<Intake> {
    const scope = await this.scopes.resolve(userId);
    return toIntakeDto(await this.parseText.execute(scope, text, 'chat'));
  }

  async proposeStockOutFromChat(
    userId: string,
    text: string,
  ): Promise<StockOut> {
    const scope = await this.scopes.resolve(userId);
    return toStockOutDto(await this.parseStockOut.execute(scope, text, 'chat'));
  }
}
