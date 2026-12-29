import { Module } from '@nestjs/common';
import { ACCOUNT_DELETION_HOOKS } from '../../modules/account/account-deletion.hook.js';
import { PUSH_SUBSCRIPTIONS_READER } from '../../modules/account/push-subscriptions.reader.js';
import {
  PRODUCT_LIST_CLEANUP,
  STOCK_ALERTS,
} from '../../modules/catalog/catalog.collaborators.js';
import { STOCK_ALERTS as INVENTORY_STOCK_ALERTS } from '../../modules/inventory/application/ports/stock-alerts.js';
import { PURCHASE_RECORDER } from '../../modules/inventory/application/ports/purchase-recorder.js';
import { CompatPurchaseRecorder } from './purchase-recorder.js';
import { CompatProductListCleanup } from './product-list-cleanup.js';
import { CompatPushSubscriptionsReader } from './push-subscriptions.reader.js';
import { CompatPushSubscriptionsRemover } from './push-subscriptions.remover.js';
import { CompatShoppingListsAttacher } from './shopping-lists.attacher.js';
import { CompatStockAlerts } from './stock-alerts.js';

/** Implementações transitórias de contextos que seguem no legado (ADR-0022). */
@Module({
  providers: [
    { provide: PRODUCT_LIST_CLEANUP, useClass: CompatProductListCleanup },
    { provide: STOCK_ALERTS, useClass: CompatStockAlerts },
    { provide: INVENTORY_STOCK_ALERTS, useExisting: STOCK_ALERTS },
    { provide: PURCHASE_RECORDER, useClass: CompatPurchaseRecorder },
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
    PRODUCT_LIST_CLEANUP,
    STOCK_ALERTS,
    INVENTORY_STOCK_ALERTS,
    PURCHASE_RECORDER,
    ACCOUNT_DELETION_HOOKS,
    PUSH_SUBSCRIPTIONS_READER,
    CompatShoppingListsAttacher,
  ],
})
export class CompatModule {}
