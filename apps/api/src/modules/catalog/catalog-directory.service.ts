import type { Product } from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import type { HouseholdDataAttacher } from '../household/household-data.attacher.js';
import { toProduct } from './catalog.mapper.js';
import {
  ProductRepository,
  type MatchingProductRow,
} from './product.repository.js';

export interface SimilarProduct {
  product: Product;
  /** Semelhança de 0 a 1; 1 para nome ou apelido idêntico. */
  score: number;
}

/** Serviço público do módulo para consulta de produtos. */
@Injectable()
export class CatalogDirectoryService implements HouseholdDataAttacher {
  constructor(
    @Inject(ProductRepository)
    private readonly products: Pick<
      ProductRepository,
      | 'findById'
      | 'findManyByIds'
      | 'findSimilar'
      | 'findSimilarMany'
      | 'listForMatching'
      | 'attachSoloTo'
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

  attachSoloData(userId: string, householdId: string): Promise<void> {
    return this.products.attachSoloTo(userId, householdId);
  }
}
