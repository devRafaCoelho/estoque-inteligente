import { Module } from '@nestjs/common';
import { PUSH_SUBSCRIPTIONS_READER } from '../../modules/account/push-subscriptions.reader.js';
import { CompatProductsAttacher } from './products.attacher.js';
import { CompatPushSubscriptionsReader } from './push-subscriptions.reader.js';
import { CompatShoppingListsAttacher } from './shopping-lists.attacher.js';

/** Implementações transitórias de contextos que seguem no legado (ADR-0022). */
@Module({
  providers: [
    {
      provide: PUSH_SUBSCRIPTIONS_READER,
      useClass: CompatPushSubscriptionsReader,
    },
    CompatProductsAttacher,
    CompatShoppingListsAttacher,
  ],
  exports: [
    PUSH_SUBSCRIPTIONS_READER,
    CompatProductsAttacher,
    CompatShoppingListsAttacher,
  ],
})
export class CompatModule {}
