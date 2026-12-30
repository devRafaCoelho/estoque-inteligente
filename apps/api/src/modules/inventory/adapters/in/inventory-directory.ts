import type { HouseholdScope } from '../../../../shared/household-scope/household-scope.js';
import type { EstimateConsumption } from '../../application/use-cases/estimate-consumption.js';

/** Estimativa em dados simples, sem expor o domínio. */
export interface ProductEstimate {
  productId: string;
  unit: string;
  quantity: number;
  outCount: number;
  avgWeeklyUsage: number | null;
  expectedCycleDays: number | null;
  lastConsumedAt: string | null;
  daysSinceLastOut: number | null;
  overdueDays: number | null;
  isOverdue: boolean;
  source: 'movements' | 'product' | 'repurchase_days' | null;
  confidence: 'high' | 'medium' | 'low' | 'none';
  stable: boolean;
  suggestedQuantity: number | null;
}

/** Serviço público de estimativas de consumo. */
export class InventoryDirectory {
  constructor(private readonly estimates: EstimateConsumption) {}

  /** Sem `productIds`, estima todos os produtos ativos do escopo. */
  async estimate(
    scope: HouseholdScope,
    productIds?: readonly string[],
  ): Promise<ProductEstimate[]> {
    const found = await this.estimates.estimate(scope, productIds);
    return found.map(({ estimate, suggested }) => ({
      productId: estimate.productId,
      unit: estimate.quantity.unit,
      quantity: estimate.quantity.value,
      outCount: estimate.outCount,
      avgWeeklyUsage: estimate.avgWeeklyUsage,
      expectedCycleDays: estimate.expectedCycleDays,
      lastConsumedAt: estimate.lastConsumedAt?.toISOString() ?? null,
      daysSinceLastOut: estimate.daysSinceLastOut,
      overdueDays: estimate.overdueDays,
      isOverdue: estimate.isOverdue,
      source: estimate.source,
      confidence: estimate.confidence,
      stable: estimate.stable,
      suggestedQuantity: suggested?.value ?? null,
    }));
  }

  /** Última baixa de qualquer membro do escopo. */
  lastOutAt(scope: HouseholdScope): Promise<Date | null> {
    return this.estimates.lastOutAt(scope);
  }

  async estimateOne(
    scope: HouseholdScope,
    productId: string,
  ): Promise<ProductEstimate | null> {
    const [estimate] = await this.estimate(scope, [productId]);
    return estimate ?? null;
  }
}
