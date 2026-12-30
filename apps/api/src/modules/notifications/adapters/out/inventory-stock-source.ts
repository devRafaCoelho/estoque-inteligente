import type { HouseholdScopeResolver } from '../../../../shared/household-scope/household-scope.resolver.js';
import type { CatalogDirectoryService } from '../../../catalog/catalog-directory.service.js';
import type { InventoryDirectory } from '../../../inventory/adapters/in/inventory-directory.js';
import type { StockSource } from '../../application/ports/stock-source.js';
import type { StockSnapshot } from '../../domain/alerts.js';

export class InventoryStockSource implements StockSource {
  constructor(
    private readonly scopes: HouseholdScopeResolver,
    private readonly catalog: CatalogDirectoryService,
    private readonly inventory: InventoryDirectory,
  ) {}

  async load(userId: string): Promise<StockSnapshot> {
    const scope = await this.scopes.resolve(userId);
    const products = await this.catalog.listActive(scope);
    if (!products.length) return { items: [], lastOutAt: null };
    const estimates = new Map(
      (await this.inventory.estimate(scope)).map((e) => [e.productId, e]),
    );
    return {
      lastOutAt: await this.inventory.lastOutAt(scope),
      items: products.map((p) => ({
        id: p.id,
        name: p.name,
        unit: p.unit,
        quantity: p.quantity,
        minQuantity: p.minQuantity,
        repurchaseDays: p.repurchaseDays,
        lastPurchasedAt: p.lastPurchasedAt ? new Date(p.lastPurchasedAt) : null,
        estimate: estimates.get(p.id) ?? null,
      })),
    };
  }

  async members(userId: string, householdId: string | null) {
    const scope = await this.scopes.resolve(userId);
    if (householdId && householdId !== scope.householdId) return [];
    return this.scopes.memberIds(scope);
  }
}
