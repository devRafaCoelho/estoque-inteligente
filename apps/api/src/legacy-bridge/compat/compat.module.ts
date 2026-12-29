import { Module } from '@nestjs/common';
import { ACCOUNT_DELETION_HOOKS } from '../../modules/account/account-deletion.hook.js';
import { PUSH_SUBSCRIPTIONS_READER } from '../../modules/account/push-subscriptions.reader.js';
import { CompatProductsAttacher } from './products.attacher.js';
import { CompatPushSubscriptionsReader } from './push-subscriptions.reader.js';
import { CompatPushSubscriptionsRemover } from './push-subscriptions.remover.js';
import { CompatShoppingListsAttacher } from './shopping-lists.attacher.js';

/** Implementações transitórias de contextos que seguem no legado (ADR-0022). */
@Module({
  providers: [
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
    CompatProductsAttacher,
    CompatShoppingListsAttacher,
  ],
  exports: [
    ACCOUNT_DELETION_HOOKS,
    PUSH_SUBSCRIPTIONS_READER,
    CompatProductsAttacher,
    CompatShoppingListsAttacher,
  ],
})
export class CompatModule {}
