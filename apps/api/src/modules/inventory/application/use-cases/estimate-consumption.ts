import {
  computeConsumptionStats,
  estimateConsumption,
  OUTS_HISTORY_LIMIT,
  suggestedQuantity,
  type ConsumptionEstimate,
} from '../../domain/consumption-estimate.js';
import type { Quantity } from '../../domain/quantity.js';
import type { InventoryScope } from '../../domain/scope.js';
import type { Clock } from '../ports/clock.js';
import type { StatsUpdate, StockLedger } from '../ports/stock-ledger.js';

export interface EstimatedProduct {
  readonly estimate: ConsumptionEstimate;
  readonly suggested: Quantity | null;
}

export class EstimateConsumption {
  constructor(
    private readonly ledger: StockLedger,
    private readonly clock: Clock,
  ) {}

  /** Duas leituras em lote, qualquer que seja o número de produtos. */
  async estimate(
    scope: InventoryScope,
    productIds?: readonly string[],
  ): Promise<EstimatedProduct[]> {
    if (productIds && !productIds.length) return [];
    const products = await this.ledger.consumptionSignals(scope, productIds);
    if (!products.length) return [];
    const outs = await this.ledger.recentOuts(
      scope,
      products.map((p) => p.productId),
      OUTS_HISTORY_LIMIT,
    );
    const now = this.clock.now();
    return products.map((product) => {
      const estimate = estimateConsumption(
        product,
        outs.get(product.productId) ?? [],
        now,
      );
      return { estimate, suggested: suggestedQuantity(estimate) };
    });
  }

  lastOutAt(scope: InventoryScope): Promise<Date | null> {
    return this.ledger.lastOutAt(scope);
  }

  /** Recalcula e grava as médias dos produtos com histórico estável. */
  async refresh(
    scope: InventoryScope,
    productIds: readonly string[],
  ): Promise<StatsUpdate[]> {
    if (!productIds.length) return [];
    const now = this.clock.now();
    const outs = await this.ledger.recentOuts(
      scope,
      [...new Set(productIds)],
      OUTS_HISTORY_LIMIT,
    );
    const updates: StatsUpdate[] = [];
    for (const [productId, movements] of outs) {
      const stats = computeConsumptionStats(movements, now);
      if (stats) {
        updates.push({
          productId,
          avgWeeklyUsage: stats.avgWeeklyUsage,
          consumptionCycleDays: stats.consumptionCycleDays,
        });
      }
    }
    if (updates.length) await this.ledger.saveConsumptionStats(scope, updates);
    return updates;
  }
}
