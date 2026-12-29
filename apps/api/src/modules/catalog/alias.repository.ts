import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { isUuid } from '../../shared/database/uuid.js';
import {
  scopeSql,
  scopeWhere,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';
import type { AliasRow } from './catalog.mapper.js';

const SELECT = { id: true, productId: true, alias: true, createdAt: true };

/** O escopo de um apelido é o do produto a que pertence. */
const ofProduct = (scope: HouseholdScope, productId: string) => ({
  productId,
  product: { ...scopeWhere(scope), deletedAt: null },
});

@Injectable()
export class AliasRepository {
  constructor(private readonly db: TransactionRunner) {}

  list(scope: HouseholdScope, productId: string): Promise<AliasRow[]> {
    return this.db.client.productAlia.findMany({
      where: ofProduct(scope, productId),
      orderBy: [{ alias: 'asc' }, { id: 'asc' }],
      select: SELECT,
    });
  }

  async isTaken(scope: HouseholdScope, alias: string): Promise<boolean> {
    const rows = await this.db.client.$queryRaw<{ id: string }[]>`
      SELECT a.id FROM product_aliases a
      JOIN products p ON p.id = a.product_id
      WHERE ${scopeSql(scope, 'p')} AND p.deleted_at IS NULL
        AND LOWER(a.alias) = LOWER(${alias})
      LIMIT 1`;
    return rows.length > 0;
  }

  create(
    scope: HouseholdScope,
    productId: string,
    alias: string,
  ): Promise<AliasRow> {
    return this.db.client.productAlia.create({
      data: { userId: scope.userId, productId, alias },
      select: SELECT,
    });
  }

  /** Libera a restrição `(user_id, alias)` presa a um produto excluído. */
  async releaseFromDeleted(
    scope: HouseholdScope,
    alias: string,
  ): Promise<void> {
    await this.db.client.$executeRaw`
      DELETE FROM product_aliases a USING products p
      WHERE p.id = a.product_id AND p.deleted_at IS NOT NULL
        AND a.user_id = ${scope.userId}::uuid
        AND LOWER(a.alias) = LOWER(${alias})`;
  }

  async delete(
    scope: HouseholdScope,
    productId: string,
    id: string,
  ): Promise<boolean> {
    if (!isUuid(id)) return false;
    const { count } = await this.db.client.productAlia.deleteMany({
      where: { id, ...ofProduct(scope, productId) },
    });
    return count === 1;
  }
}
