import { Inject, Injectable } from '@nestjs/common';
import {
  Prisma,
  type ShoppingList,
  type ShoppingListItem,
} from '../../generated/prisma/client.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { isUuid } from '../../shared/database/uuid.js';
import {
  scopeSql,
  scopeWhere,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';
import { sortItems, type ListItem, type NewItem } from './list-items.js';

export type ListRow = ShoppingList;
export type ItemChanges = Partial<NewItem & { checked: boolean }>;

const toItem = (row: ShoppingListItem): ListItem => ({
  id: row.id,
  productId: row.productId,
  name: row.name,
  suggestedQty: row.suggestedQty?.toNumber() ?? null,
  unit: row.unit ?? 'un',
  priority: row.priority,
  origin: row.origin,
  checked: row.checked,
  sortOrder: row.sortOrder,
  createdAt: row.createdAt,
});

@Injectable()
export class ShoppingListRepository {
  constructor(
    @Inject(TransactionRunner) private readonly db: TransactionRunner,
  ) {}

  findActive(scope: HouseholdScope): Promise<ListRow | null> {
    return this.db.client.shoppingList.findFirst({
      where: { ...scopeWhere(scope), status: 'active' },
    });
  }

  findById(id: string): Promise<ListRow | null> {
    return this.db.client.shoppingList.findUnique({ where: { id } });
  }

  /** Lista ativa do escopo, criada no primeiro acesso. */
  async ensureActive(scope: HouseholdScope): Promise<ListRow> {
    const found = await this.findActive(scope);
    if (found) return found;
    await this.create(scope);
    const created = await this.findActive(scope);
    if (!created) throw new Error('Lista ativa indisponível.');
    return created;
  }

  /** Trava a lista ativa até o fim da transação. */
  async lockActive(scope: HouseholdScope): Promise<ListRow | null> {
    if (!this.db.inTransaction) throw new Error('lockActive exige transação.');
    const [row] = await this.db.client.$queryRaw<{ id: string }[]>`
      SELECT id::text AS id FROM shopping_lists
      WHERE status = 'active' AND ${scopeSql(scope)}
      FOR NO KEY UPDATE`;
    return row ? this.findById(row.id) : null;
  }

  async lockOrCreate(scope: HouseholdScope): Promise<ListRow> {
    const found = await this.lockActive(scope);
    if (found) return found;
    await this.create(scope);
    const created = await this.lockActive(scope);
    if (!created) throw new Error('Lista ativa indisponível.');
    return created;
  }

  async lock(id: string): Promise<void> {
    await this.db.client
      .$queryRaw`SELECT id FROM shopping_lists WHERE id = ${id}::uuid FOR NO KEY UPDATE`;
  }

  touch(id: string, generatedBy?: string): Promise<ListRow> {
    return this.db.client.shoppingList.update({
      where: { id },
      data: { updatedAt: new Date(), generatedBy },
    });
  }

  async items(listId: string): Promise<ListItem[]> {
    const rows = await this.db.client.shoppingListItem.findMany({
      where: { shoppingListId: listId },
      orderBy: { id: 'asc' },
    });
    return sortItems(rows.map(toItem));
  }

  async findItem(listId: string, id: string): Promise<ListItem | null> {
    if (!isUuid(id)) return null;
    const row = await this.db.client.shoppingListItem.findFirst({
      where: { id, shoppingListId: listId },
    });
    return row && toItem(row);
  }

  async createItems(
    listId: string,
    items: readonly NewItem[],
  ): Promise<ListItem[]> {
    if (!items.length) return [];
    // Mesmo relógio dos eventos, que comparam as duas datas.
    const createdAt = new Date();
    const rows = await this.db.client.shoppingListItem.createManyAndReturn({
      data: items.map((item, sortOrder) => ({
        shoppingListId: listId,
        productId: item.productId,
        name: item.name,
        suggestedQty: item.suggestedQty,
        unit: item.unit,
        priority: item.priority,
        origin: item.origin,
        sortOrder,
        createdAt,
      })),
    });
    return rows.map(toItem).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async updateItem(id: string, changes: ItemChanges): Promise<ListItem> {
    return toItem(
      await this.db.client.shoppingListItem.update({
        where: { id },
        data: changes,
      }),
    );
  }

  async updateItems(listId: string, items: readonly ListItem[]) {
    if (!items.length) return;
    const rows = items.map(
      (i) => Prisma.sql`(${i.id}::uuid, ${i.productId}::uuid, ${i.name}::text,
        ${i.suggestedQty}::numeric, ${i.unit}::stock_unit,
        ${i.priority}::shopping_item_priority, ${i.origin}::shopping_item_origin)`,
    );
    await this.db.client.$executeRaw`
      UPDATE shopping_list_items i SET
        product_id = v.product_id, name = v.name, suggested_qty = v.qty,
        unit = v.unit, priority = v.priority, origin = v.origin
      FROM (VALUES ${Prisma.join(rows)})
        AS v(id, product_id, name, qty, unit, priority, origin)
      WHERE i.id = v.id AND i.shopping_list_id = ${listId}::uuid`;
  }

  async removeItems(listId: string, ids?: readonly string[]): Promise<void> {
    if (ids && !ids.length) return;
    await this.db.client.shoppingListItem.deleteMany({
      where: { shoppingListId: listId, ...(ids && { id: { in: [...ids] } }) },
    });
  }

  async removeProduct(productId: string): Promise<void> {
    await this.db.client.shoppingListItem.deleteMany({ where: { productId } });
  }

  async attachSoloTo(userId: string, householdId: string): Promise<void> {
    await this.db.client.shoppingList.updateMany({
      where: { userId, householdId: null },
      data: { householdId, updatedAt: new Date() },
    });
  }

  private async create(scope: HouseholdScope): Promise<void> {
    await this.db.client.$executeRaw`
      INSERT INTO shopping_lists (user_id, household_id)
      VALUES (${scope.userId}::uuid, ${scope.householdId}::uuid)
      ON CONFLICT DO NOTHING`;
  }
}
