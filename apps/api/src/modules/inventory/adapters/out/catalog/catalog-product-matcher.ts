import type { CatalogProduct } from '../../../application/ports/product-catalog.js';
import type { ProductMatcher } from '../../../application/ports/product-matcher.js';
import {
  canMatchBySimilarity,
  createMatcher,
  MIN_SIMILARITY,
} from '../../../domain/product-matching.js';
import type { InventoryScope } from '../../../domain/scope.js';
import { toCatalogProduct, type CatalogDirectory } from './catalog-adapter.js';

/** Duas consultas no máximo, qualquer que seja o número de nomes. */
export class CatalogProductMatcher implements ProductMatcher {
  constructor(private readonly catalog: CatalogDirectory) {}

  async match(
    scope: InventoryScope,
    names: readonly string[],
  ): Promise<(CatalogProduct | null)[]> {
    if (!names.length) return [];
    const candidates = await this.catalog.listForMatching(scope);
    if (!candidates.length) return names.map(() => null);

    const find = createMatcher(candidates);
    const byId = new Map(candidates.map((c) => [c.id, toCatalogProduct(c)]));
    const found = names.map((name) => find(name)?.id ?? null);

    const pending = [
      ...new Set(
        names.filter((name, i) => !found[i] && canMatchBySimilarity(name)),
      ),
    ];
    const similar = pending.length
      ? await this.catalog.findSimilarMany(scope, pending, MIN_SIMILARITY)
      : new Map<string, string>();

    return names.map((name, i) => {
      const id = found[i] ?? similar.get(name);
      return (id && byId.get(id)) || null;
    });
  }
}
