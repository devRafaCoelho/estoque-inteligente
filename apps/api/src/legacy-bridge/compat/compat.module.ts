import { Module } from '@nestjs/common';
import { ACCOUNT_DELETION_HOOKS } from '../../modules/account/account-deletion.hook.js';
import { PUSH_SUBSCRIPTIONS_READER } from '../../modules/account/push-subscriptions.reader.js';
import {
  PRODUCT_LIST_CLEANUP,
  PRODUCT_STOCK,
  STOCK_ALERTS,
} from '../../modules/catalog/catalog.collaborators.js';
import { CompatProductListCleanup } from './product-list-cleanup.js';
import { CompatProductStock } from './product-stock.js';
import { CompatPushSubscriptionsReader } from './push-subscriptions.reader.js';
import { CompatPushSubscriptionsRemover } from './push-subscriptions.remover.js';
import { CompatShoppingListsAttacher } from './shopping-lists.attacher.js';
import { CompatStockAlerts } from './stock-alerts.js';

/** Implementações transitórias de contextos que seguem no legado (ADR-0022). */
@Module({
  providers: [
    { provide: PRODUCT_STOCK, useClass: CompatProductStock },
    { provide: PRODUCT_LIST_CLEANUP, useClass: CompatProductListCleanup },
    { provide: STOCK_ALERTS, useClass: CompatStockAlerts },
    {
      provide: PUSH_SUBSCRIPTIONS_READER,
      useClass: CompatPushSubscriptionsReader,
    },
    {
      provide: ACCOUNT_DELETION_HOOKS,
      inject: [CompatPushSubscriptionsRemover],
      useFactory: (remover: CompatPushSubscriptionsRemover) => [remover],
    },
    CompatPushSubscriptionsRemover,
    CompatShoppingListsAttacher,
  ],
  exports: [
    PRODUCT_STOCK,
    PRODUCT_LIST_CLEANUP,
    STOCK_ALERTS,
    ACCOUNT_DELETION_HOOKS,
    PUSH_SUBSCRIPTIONS_READER,
    CompatShoppingListsAttacher,
  ],
})
export class CompatModule {}
