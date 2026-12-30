import { Module, type DynamicModule } from '@nestjs/common';
import { NotificationsDataModule } from './modules/notifications/notifications-data.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ShoppingModule } from './modules/shopping/shopping.module.js';
import { ShoppingDataModule } from './modules/shopping/shopping-data.module.js';
import { ShoppingDataService } from './modules/shopping/shopping-data.service.js';
import { AccountModule } from './modules/account/account.module.js';
import { AssistantModule } from './modules/assistant/assistant.module.js';
import { CatalogDirectoryService } from './modules/catalog/catalog-directory.service.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { FinanceModule } from './modules/finance/finance.module.js';
import { HouseholdModule } from './modules/household/household.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { InventoryLedgerModule } from './modules/inventory/inventory-ledger.module.js';
import { AuthModule } from './shared/auth/auth.module.js';
import type { AppConfig } from './shared/config/config.js';
import { ConfigModule } from './shared/config/config.module.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { EmailModule } from './shared/email/email.module.js';
import { ErrorsModule } from './shared/errors/errors.module.js';
import { HealthModule } from './shared/health/health.module.js';
import { HouseholdScopeModule } from './shared/household-scope/household-scope.module.js';
import { IdempotencyModule } from './shared/idempotency/idempotency.module.js';
import { createLogger, type AppLogger } from './shared/logging/logger.js';
import { loggingModule } from './shared/logging/logging.module.js';
import { OutboxModule } from './shared/outbox/outbox.module.js';
import { RateLimitModule } from './shared/rate-limit/rate-limit.module.js';
import { ValidationModule } from './shared/validation/validation.module.js';

@Module({})
export class AppModule {
  static forRoot(
    config: AppConfig,
    logger: AppLogger = createLogger(config),
  ): DynamicModule {
    const account = AccountModule.withDeps(NotificationsDataModule);
    const catalog = CatalogModule.withDeps({
      imports: [InventoryLedgerModule, ShoppingDataModule],
    });
    const household = HouseholdModule.withDeps({
      imports: [account, catalog, ShoppingDataModule],
      attachers: [CatalogDirectoryService, ShoppingDataService],
    });
    const inventory = InventoryModule.withDeps(catalog);
    const notifications = NotificationsModule.withDeps([account, catalog]);
    const shopping = ShoppingModule.withDeps([account, catalog, inventory]);
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        loggingModule(logger),
        DatabaseModule,
        ErrorsModule,
        ValidationModule,
        AuthModule,
        EmailModule,
        RateLimitModule,
        IdempotencyModule,
        OutboxModule,
        HealthModule,
        account,
        HouseholdScopeModule.forRoot(household),
        catalog,
        inventory,
        FinanceModule,
        notifications,
        DashboardModule.withDeps(notifications),
        shopping,
        AssistantModule.withDeps([account, catalog, inventory, shopping]),
      ],
    };
  }
}
