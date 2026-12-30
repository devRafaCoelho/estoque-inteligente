import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import {
  HOUSEHOLD_SCOPE_RESOLVER,
  type HouseholdScopeResolver,
} from '../../shared/household-scope/household-scope.resolver.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import {
  EventConsumers,
  type EventConsumer,
} from '../../shared/outbox/event-consumers.js';
import type { EventOf } from '../../shared/outbox/events.js';
import { planRestock, purchasedItems, type SyncPlan } from './list-sync.js';
import { ShoppingListRepository } from './shopping-list.repository.js';
import { ShoppingProducts } from './shopping-products.js';
import { SuggestionGenerator } from './suggestions/suggestion-rule.js';

type StockEvent = 'IntakeConfirmed' | 'StockOutConfirmed';

/** Mantém a lista em dia com entradas e baixas. */
@Injectable()
export class ShoppingSyncConsumer
  implements EventConsumer<StockEvent>, OnModuleInit
{
  readonly name = 'shopping.sync-list';
  readonly types = ['IntakeConfirmed', 'StockOutConfirmed'] as const;

  constructor(
    @Inject(EventConsumers) private readonly consumers: EventConsumers,
    @Inject(HOUSEHOLD_SCOPE_RESOLVER)
    private readonly scopes: HouseholdScopeResolver,
    @Inject(ShoppingListRepository)
    private readonly lists: ShoppingListRepository,
    @Inject(ShoppingProducts) private readonly products: ShoppingProducts,
    @Inject(SuggestionGenerator)
    private readonly generator: SuggestionGenerator,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  onModuleInit(): void {
    this.consumers.register(this);
  }

  /** Roda na transação da entrega. */
  async handle(event: EventOf<StockEvent>): Promise<void> {
    const scope = await this.scopes.resolve(event.userId);
    if (event.householdId && event.householdId !== scope.householdId) return;
    const list = await this.lists.lockActive(scope);
    if (!list) return;
    const items = await this.lists.items(list.id);

    let plan: SyncPlan;
    if (event.type === 'IntakeConfirmed') {
      plan = {
        create: [],
        update: [],
        remove: purchasedItems(items, event.items, new Date(event.occurredAt)),
      };
    } else {
      const products = await this.products.activeByIds(
        scope,
        event.items.map((i) => i.productId),
      );
      plan = planRestock(
        items,
        products,
        this.generator,
        list.generatedBy === 'rules',
      );
    }

    const { create, update, remove } = plan;
    if (!create.length && !update.length && !remove.length) return;
    await this.lists.removeItems(list.id, remove);
    await this.lists.updateItems(list.id, update);
    await this.lists.createItems(list.id, create);
    await this.lists.touch(list.id);
    this.logger.info(
      {
        event: 'shopping.list_synced',
        listId: list.id,
        type: event.type,
        created: create.length,
        updated: update.length,
        removed: remove.length,
      },
      'shopping.list_synced',
    );
  }
}
