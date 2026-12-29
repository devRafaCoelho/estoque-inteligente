import type {
  ProductAlias,
  ProductAliasDeleteResponse,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import {
  isUniqueViolation,
  TransactionRunner,
} from '../../shared/database/transaction-runner.js';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import { AliasRepository } from './alias.repository.js';
import {
  aliasIsProductName,
  aliasNotFound,
  aliasTaken,
  productNotFound,
} from './catalog.errors.js';
import { toAlias } from './catalog.mapper.js';
import { ProductRepository } from './product.repository.js';

@Injectable()
export class AliasService {
  constructor(
    @Inject(ProductRepository)
    private readonly products: Pick<
      ProductRepository,
      'findById' | 'idsNamed' | 'lockNames'
    >,
    @Inject(AliasRepository)
    private readonly aliases: Pick<
      AliasRepository,
      'list' | 'isTaken' | 'create' | 'releaseFromDeleted' | 'delete'
    >,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
  ) {}

  async list(
    scope: HouseholdScope,
    productId: string,
  ): Promise<ProductAlias[]> {
    const id = await this.requireProduct(scope, productId);
    return (await this.aliases.list(scope, id)).map(toAlias);
  }

  async add(
    scope: HouseholdScope,
    productId: string,
    text: string,
  ): Promise<ProductAlias> {
    const alias = text.trim();
    try {
      const row = await this.tx.run(async () => {
        // Mesmo lock da criação de produtos, para a checagem cruzada valer.
        await this.products.lockNames(scope);
        const id = await this.requireProduct(scope, productId);
        const named = await this.products.idsNamed(scope, alias);
        if (named.some((other) => other !== id)) throw aliasIsProductName();
        if (await this.aliases.isTaken(scope, alias)) throw aliasTaken();
        await this.aliases.releaseFromDeleted(scope, alias);
        return this.aliases.create(scope, id, alias);
      });
      return toAlias(row);
    } catch (error) {
      // A restrição por pessoa alcança apelidos fora do escopo atual.
      throw isUniqueViolation(error) ? aliasTaken() : error;
    }
  }

  async remove(
    scope: HouseholdScope,
    productId: string,
    aliasId: string,
  ): Promise<ProductAliasDeleteResponse> {
    const id = await this.requireProduct(scope, productId);
    if (!(await this.aliases.delete(scope, id, aliasId))) {
      throw aliasNotFound();
    }
    return { deleted: true, aliasId: aliasId.toLowerCase() };
  }

  /** Devolve o id normalizado, já que a URL pode trazê-lo em maiúsculas. */
  private async requireProduct(
    scope: HouseholdScope,
    productId: string,
  ): Promise<string> {
    const product = await this.products.findById(scope, productId);
    if (!product) throw productNotFound();
    return product.id;
  }
}
