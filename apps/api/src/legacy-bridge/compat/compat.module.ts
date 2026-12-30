import { Module } from '@nestjs/common';
import { ACCOUNT_DELETION_HOOKS } from '../../modules/account/account-deletion.hook.js';
import { PUSH_SUBSCRIPTIONS_READER } from '../../modules/account/push-subscriptions.reader.js';
import { STOCK_ALERTS } from '../../modules/catalog/catalog.collaborators.js';
import { DASHBOARD_ALERTS_REFRESH } from '../../modules/dashboard/dashboard.collaborators.js';
import { CompatPushSubscriptionsReader } from './push-subscriptions.reader.js';
import { CompatPushSubscriptionsRemover } from './push-subscriptions.remover.js';
import { CompatStockAlerts } from './stock-alerts.js';

/** Implementações transitórias de contextos que seguem no legado (ADR-0022). */
@Module({
  providers: [
    { provide: STOCK_ALERTS, useClass: CompatStockAlerts },
    { provide: DASHBOARD_ALERTS_REFRESH, useExisting: STOCK_ALERTS },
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
  ],
  exports: [
    STOCK_ALERTS,
    DASHBOARD_ALERTS_REFRESH,
    ACCOUNT_DELETION_HOOKS,
    PUSH_SUBSCRIPTIONS_READER,
  ],
})
export class CompatModule {}
