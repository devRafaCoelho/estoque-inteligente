import { randomUUID } from 'node:crypto';
import type { Product, ProductCategory, StockUnit } from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import type { HouseholdDataAttacher } from '../household/household-data.attacher.js';
import { toProduct } from './catalog.mapper.js';
import {
  ProductRepository,
  type MatchingProductRow,
  type NewProduct,
  type ProductDetails,
} from './product.repository.js';

export interface SimilarProduct {
  product: Product;
  /** Semelhança de 0 a 1; 1 para nome ou apelido idêntico. */
  score: number;
}

export interface IntakeDetails {
  productId: string;
  unit: StockUnit;
  category: ProductCategory;
  unitPrice: number | null;
}

export interface IntakeLine extends Omit<IntakeDetails, 'productId'> {
  productId: string | null;
  name: string;
}

/** Serviço público do módulo para consulta de produtos. */
@Injectable()
export class CatalogDirectoryService implements HouseholdDataAttacher {
  constructor(
    @Inject(ProductRepository)
    private readonly products: Pick<
      ProductRepository,
      | 'list'
      | 'findById'
      | 'findManyByIds'
      | 'findSimilar'
      | 'findSimilarMany'
      | 'listForMatching'
      | 'attachSoloTo'
      | 'lockNames'
      | 'resolveNames'
      | 'createMany'
      | 'updateDetails'
    >,
  ) {}

  async findById(scope: HouseholdScope, id: string): Promise<Product | null> {
    const row = await this.products.findById(scope, id);
    return row && toProduct(row);
  }

  async findManyByIds(
    scope: HouseholdScope,
    ids: string[],
  ): Promise<Product[]> {
    if (!ids.length) return [];
    return (await this.products.findManyByIds(scope, ids)).map(toProduct);
  }

  /** Produtos ativos do escopo, em ordem de nome. */
  async listActive(scope: HouseholdScope): Promise<Product[]> {
    return (await this.products.list(scope, { active: true })).map(toProduct);
  }

  async findSimilar(
    scope: HouseholdScope,
    text: string,
    limit = 5,
  ): Promise<SimilarProduct[]> {
    const term = text.trim();
    if (!term) return [];
    const rows = await this.products.findSimilar(
      scope,
      term,
      Math.min(Math.max(Math.trunc(limit), 1), 50),
    );
    return rows.map((row) => ({ product: toProduct(row), score: row.score }));
  }

  /** Produtos ativos do escopo, com apelidos. */
  listForMatching(scope: HouseholdScope): Promise<MatchingProductRow[]> {
    return this.products.listForMatching(scope);
  }

  /** Id do produto mais parecido com cada texto, acima de `minScore`. */
  async findSimilarMany(
    scope: HouseholdScope,
    texts: string[],
    minScore: number,
  ): Promise<Map<string, string>> {
    const unique = [...new Set(texts.filter((text) => text.trim()))];
    const found = new Map<string, string>();
    if (!unique.length) return found;
    for (const { position, id } of await this.products.findSimilarMany(
      scope,
      unique,
      minScore,
    )) {
      const text = unique[position];
      if (text !== undefined) found.set(text, id);
    }
    return found;
  }

  /**
   * Id do produto de cada item, criando os que faltam com saldo zero.
   * Deve rodar numa transação. Se algum vínculo for desconhecido, nada é
   * criado e todas as posições voltam nulas, exceto os vínculos válidos.
   */
  async prepareIntake(
    scope: HouseholdScope,
    items: readonly IntakeLine[],
  ): Promise<(string | null)[]> {
    await this.products.lockNames(scope);
    const linked = items.flatMap((i) => (i.productId ? [i.productId] : []));
    const known = new Set(
      linked.length
        ? (await this.products.findManyByIds(scope, linked)).map((p) => p.id)
        : [],
    );
    const linkOf = (id: string | null) =>
      id && known.has(id.toLowerCase()) ? id.toLowerCase() : null;
    if (linked.some((id) => !linkOf(id))) {
      return items.map((i) => linkOf(i.productId));
    }

    const unlinked = items.filter((i) => !i.productId);
    const resolved = await this.products.resolveNames(
      scope,
      unlinked.map((i) => i.name),
    );
    const byKey = new Map<string, string>();
    const created: (NewProduct & { id: string })[] = [];
    const ids = unlinked.map((item, index) => {
      const match = resolved[index];
      if (!match) throw new Error('Nome sem resolução.');
      const existing = match.id ?? byKey.get(match.key);
      if (existing) return existing;
      const id = randomUUID();
      byKey.set(match.key, id);
      created.push({
        id,
        name: item.name,
        unit: item.unit,
        category: item.category,
        minQuantity: 1,
        avgUnitPrice: item.unitPrice,
      });
      return id;
    });
    await this.products.createMany(scope, created);

    let next = 0;
    return items.map((i) =>
      i.productId ? linkOf(i.productId) : (ids[next++] ?? null),
    );
  }

  /** Aplica os detalhes em sequência; chamar com as linhas já travadas. */
  async applyIntakeDetails(
    scope: HouseholdScope,
    details: readonly IntakeDetails[],
  ): Promise<void> {
    const merged = new Map<string, ProductDetails>();
    for (const d of details) {
      merged.set(d.productId, {
        id: d.productId,
        unit: d.unit,
        category: d.category,
        avgUnitPrice:
          d.unitPrice ?? merged.get(d.productId)?.avgUnitPrice ?? null,
      });
    }
    await this.products.updateDetails(scope, [...merged.values()]);
  }

  attachSoloData(userId: string, householdId: string): Promise<void> {
    return this.products.attachSoloTo(userId, householdId);
  }
}
