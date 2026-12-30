import { Module, type DynamicModule, type OnModuleInit } from '@nestjs/common';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import { AccountDeletionHooks } from '../account/account-deletion.hook.js';
import { ShoppingDataModule } from './shopping-data.module.js';
import { ShoppingListController } from './shopping-list.controller.js';
import { ShoppingListService } from './shopping-list.service.js';
import { ShoppingProducts } from './shopping-products.js';
import {
  SharedShoppingListController,
  ShoppingShareController,
} from './shopping-share.controller.js';
import { ShoppingShareRepository } from './shopping-share.repository.js';
import { ShoppingShareService } from './shopping-share.service.js';
import { ShoppingSyncConsumer } from './shopping-sync.consumer.js';
import { registerShoppingErrors } from './shopping.errors.js';
import { defaultGenerator } from './suggestions/stock-rules.js';
import { SuggestionGenerator } from './suggestions/suggestion-rule.js';

@Module({
  imports: [ShoppingDataModule],
  controllers: [
    ShoppingListController,
    SharedShoppingListController,
    ShoppingShareController,
  ],
  providers: [
    { provide: SuggestionGenerator, useFactory: defaultGenerator },
    ShoppingProducts,
    ShoppingListService,
    ShoppingShareRepository,
    ShoppingShareService,
    ShoppingSyncConsumer,
  ],
  exports: [ShoppingListService],
})
export class ShoppingModule implements OnModuleInit {
  /** `imports` traz os módulos de conta, catálogo e estoque. */
  static withDeps(imports: DynamicModule[]): DynamicModule {
    return { module: ShoppingModule, imports };
  }

  constructor(
    private readonly errors: DomainErrorRegistry,
    private readonly deletionHooks: AccountDeletionHooks,
    private readonly shares: ShoppingShareService,
  ) {}

  onModuleInit(): void {
    registerShoppingErrors(this.errors);
    this.deletionHooks.register(this.shares);
  }
}
