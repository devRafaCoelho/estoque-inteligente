import type {
  ShoppingItem,
  ShoppingItemAddRequest,
  ShoppingItemAddResponse,
  ShoppingItemDeleteResponse,
  ShoppingItemUpdateRequest,
  ShoppingList,
  ShoppingSuggestions,
  ShoppingViewMode,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { AccountDirectoryService } from '../account/account-directory.service.js';
import { ItemTextReader } from '../inventory/adapters/in/item-text-reader.js';
import {
  isPendingSuggestion,
  itemKey,
  MAX_NAME,
  planAddition,
  roundQuantity,
  type ListItem,
  type NewItem,
} from './list-items.js';
import { ShoppingProducts } from './shopping-products.js';
import {
  ShoppingListRepository,
  type ListRow,
} from './shopping-list.repository.js';
import {
  emptyAddition,
  itemNotFound,
  unsupportedMode,
} from './shopping.errors.js';
import { toItemDto, toListDto } from './shopping.mapper.js';
import {
  missingSuggestions,
  SuggestionGenerator,
  type StockProduct,
} from './suggestions/suggestion-rule.js';

const PREVIEW_NAMES = 8;

const clip = (name: string) => [...name.trim()].slice(0, MAX_NAME).join('');

@Injectable()
export class ShoppingListService {
  constructor(
    @Inject(ShoppingListRepository)
    private readonly lists: ShoppingListRepository,
    @Inject(ShoppingProducts) private readonly products: ShoppingProducts,
    @Inject(SuggestionGenerator)
    private readonly generator: SuggestionGenerator,
    @Inject(AccountDirectoryService)
    private readonly accounts: Pick<
      AccountDirectoryService,
      'shoppingViewMode' | 'setShoppingViewMode'
    >,
    @Inject(ItemTextReader)
    private readonly reader: Pick<ItemTextReader, 'read'>,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  async active(scope: HouseholdScope): Promise<ShoppingList> {
    return this.detail(scope, await this.lists.ensureActive(scope));
  }

  /** Itens pendentes, sem criar a lista quando ela não existe. */
  async pendingItems(scope: HouseholdScope): Promise<ShoppingItem[]> {
    const list = await this.lists.findActive(scope);
    if (!list) return [];
    const items = await this.lists.items(list.id);
    return items.filter((i) => !i.checked).map(toItemDto);
  }

  async preview(
    scope: HouseholdScope,
    mode = 'rules',
  ): Promise<ShoppingSuggestions> {
    if (mode !== 'rules') throw unsupportedMode();
    const list = await this.lists.findActive(scope);
    const current = list ? await this.lists.items(list.id) : [];
    const fresh = this.missing(await this.products.active(scope), current);
    const pending = current.filter((i) => !i.checked);
    return {
      mode: 'rules',
      newCount: fresh.length,
      newSuggestions: fresh.map(
        ({ name, suggestedQty, unit, priority, origin }) => ({
          name,
          suggestedQty,
          unit,
          priority,
          origin,
        }),
      ),
      pendingCount: pending.length,
      pendingNames: pending.slice(0, PREVIEW_NAMES).map((i) => i.name),
    };
  }

  async generate(scope: HouseholdScope, mode: 'rules'): Promise<ShoppingList> {
    const { list, count } = await this.tx.run(async () => {
      const locked = await this.lists.lockOrCreate(scope);
      const current = await this.lists.items(locked.id);
      const stale = current.filter(isPendingSuggestion);
      await this.lists.removeItems(
        locked.id,
        stale.map((i) => i.id),
      );
      const kept = current.filter((i) => !isPendingSuggestion(i));
      const fresh = this.missing(await this.products.active(scope), kept);
      await this.lists.createItems(locked.id, fresh);
      return {
        list: await this.lists.touch(locked.id, mode),
        count: fresh.length,
      };
    });
    this.logger.info(
      {
        event: 'shopping.list_generated',
        listId: list.id,
        userId: scope.userId,
        itemCount: count,
      },
      'shopping.list_generated',
    );
    return this.detail(scope, list);
  }

  async setViewMode(
    scope: HouseholdScope,
    mode: ShoppingViewMode,
  ): Promise<ShoppingList> {
    await this.accounts.setShoppingViewMode(scope.userId, mode);
    return this.active(scope);
  }

  async add(
    scope: HouseholdScope,
    body: ShoppingItemAddRequest,
  ): Promise<ShoppingItemAddResponse> {
    const incoming = await this.incoming(scope, body);
    const { list, created, update } = await this.tx.run(async () => {
      const locked = await this.lists.lockOrCreate(scope);
      const plan = planAddition(await this.lists.items(locked.id), incoming);
      await this.lists.updateItems(locked.id, plan.update);
      return {
        update: plan.update,
        created: await this.lists.createItems(locked.id, plan.create),
        list: await this.lists.touch(locked.id),
      };
    });
    const [first] = [...created, ...update];
    if (!first) throw emptyAddition();
    return {
      items: [...update, ...created].map(toItemDto),
      item: toItemDto(first),
      createdCount: created.length,
      updatedCount: update.length,
      list: await this.detail(scope, list),
    };
  }

  async update(
    scope: HouseholdScope,
    id: string,
    changes: ShoppingItemUpdateRequest,
  ): Promise<ShoppingItem> {
    return this.withItem(scope, id, async (item) => {
      const productId = changes.productId
        ? await this.products.require(scope, changes.productId)
        : changes.productId;
      return toItemDto(
        await this.lists.updateItem(item.id, { ...changes, productId }),
      );
    });
  }

  remove(
    scope: HouseholdScope,
    id: string,
  ): Promise<ShoppingItemDeleteResponse> {
    return this.withItem(scope, id, async (item, listId) => {
      await this.lists.removeItems(listId, [item.id]);
      return { deleted: true };
    });
  }

  async clear(scope: HouseholdScope): Promise<ShoppingList> {
    const list = await this.tx.run(async () => {
      const locked = await this.lists.lockOrCreate(scope);
      await this.lists.removeItems(locked.id);
      return this.lists.touch(locked.id);
    });
    return this.detail(scope, list);
  }

  private missing(products: StockProduct[], current: ListItem[]) {
    return missingSuggestions(this.generator.suggest(products), current);
  }

  /** Roda fora da transação, porque a leitura de texto pode usar IA. */
  private async incoming(
    scope: HouseholdScope,
    body: ShoppingItemAddRequest,
  ): Promise<NewItem[]> {
    const productId = body.productId
      ? await this.products.require(scope, body.productId)
      : null;
    const products = productId ? [] : await this.products.active(scope);
    const byKey = new Map(products.map((p) => [itemKey(p), p.id]));
    const build = (
      name: string,
      quantity: number | null,
      unit: NewItem['unit'],
    ): NewItem => ({
      productId: productId ?? byKey.get(itemKey({ name, unit })) ?? null,
      name: clip(name),
      suggestedQty: quantity && quantity > 0 ? roundQuantity(quantity) : null,
      unit,
      priority: body.priority,
      origin: 'manual',
    });

    const text = body.text ?? body.name ?? '';
    const unit = body.unit ?? 'un';
    if (body.suggestedQty != null) {
      return [build(body.name ?? text, body.suggestedQty, unit)];
    }
    const read = await this.reader.read(
      scope.userId,
      text,
      products.map((p) => p.name),
    );
    const items = read
      .filter((i) => i.name.trim())
      .map((i) => build(i.name, i.quantity, i.unit));
    return items.length ? items : [build(text, null, unit)];
  }

  private withItem<T>(
    scope: HouseholdScope,
    id: string,
    work: (item: ListItem, listId: string) => Promise<T>,
  ): Promise<T> {
    return this.tx.run(async () => {
      const list = await this.lists.lockActive(scope);
      const item = list && (await this.lists.findItem(list.id, id));
      if (!list || !item) throw itemNotFound();
      const result = await work(item, list.id);
      await this.lists.touch(list.id);
      return result;
    });
  }

  private async detail(
    scope: HouseholdScope,
    list: ListRow,
  ): Promise<ShoppingList> {
    const items = await this.lists.items(list.id);
    return toListDto(
      list,
      items,
      await this.accounts.shoppingViewMode(scope.userId),
      await this.products.estimate(scope, items),
    );
  }
}
