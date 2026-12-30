import {
  Inject,
  Module,
  type DynamicModule,
  type OnApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../../shared/config/config.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { construct, dep, provide } from '../../shared/di/providers.js';
import {
  EMAIL_SENDER,
  type EmailSender,
} from '../../shared/email/email-sender.js';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import {
  HOUSEHOLD_SCOPE_RESOLVER,
  type HouseholdScopeResolver,
} from '../../shared/household-scope/household-scope.resolver.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { EventConsumers } from '../../shared/outbox/event-consumers.js';
import { AccountDirectoryService } from '../account/account-directory.service.js';
import { CatalogDirectoryService } from '../catalog/catalog-directory.service.js';
import { DASHBOARD_ALERTS_REFRESH } from '../dashboard/dashboard.collaborators.js';
import { InventoryDirectory } from '../inventory/adapters/in/inventory-directory.js';
import { InventoryLedgerModule } from '../inventory/inventory-ledger.module.js';
import { AlertsConsumer } from './adapters/in/alerts.consumer.js';
import { NotificationJobsController } from './adapters/in/http/notification-jobs.controller.js';
import { registerNotificationsErrors } from './adapters/in/http/notifications-errors.js';
import { NotificationsController } from './adapters/in/http/notifications.controller.js';
import { NotificationsFacade } from './adapters/in/notifications.facade.js';
import { AccountRecipients } from './adapters/out/account-recipients.js';
import { EmailChannel } from './adapters/out/channels/email-channel.js';
import { FcmChannel } from './adapters/out/channels/fcm-channel.js';
import { HttpFcmGateway } from './adapters/out/channels/fcm-gateway.js';
import { InAppChannel } from './adapters/out/channels/in-app-channel.js';
import { VapidPushGateway } from './adapters/out/channels/vapid-push-gateway.js';
import { WebPushChannel } from './adapters/out/channels/web-push-channel.js';
import { InventoryStockSource } from './adapters/out/inventory-stock-source.js';
import { TransactionalUnitOfWork } from './adapters/out/persistence/transactional-unit-of-work.js';
import {
  PinoNotificationsLogger,
  SystemClock,
} from './adapters/out/system-adapters.js';
import { Dispatcher } from './application/dispatcher.js';
import {
  CLOCK,
  ID_GENERATOR,
  type Clock,
  type IdGenerator,
} from './application/ports/clock.js';
import {
  NOTIFICATION_CHANNELS,
  type NotificationChannel,
} from './application/ports/notification-channel.js';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from './application/ports/notification-repository.js';
import {
  NOTIFICATIONS_LOGGER,
  type NotificationsLogger,
} from './application/ports/notifications-logger.js';
import {
  FCM_GATEWAY,
  PUSH_DEVICE_REPOSITORY,
  type FcmGateway,
  type PushDeviceRepository,
} from './application/ports/push-devices.js';
import {
  PUSH_GATEWAY,
  type PushGateway,
} from './application/ports/push-gateway.js';
import {
  PUSH_SUBSCRIPTION_REPOSITORY,
  type PushSubscriptionRepository,
} from './application/ports/push-subscription-repository.js';
import { RECIPIENTS, type Recipients } from './application/ports/recipients.js';
import {
  STOCK_SOURCE,
  type StockSource,
} from './application/ports/stock-source.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from './application/ports/unit-of-work.js';
import { EvaluateAlerts } from './application/use-cases/evaluate-alerts.js';
import {
  CountUnread,
  ListNotifications,
  MarkAllNotificationsRead,
  MarkNotificationRead,
} from './application/use-cases/inbox.js';
import { ManagePushSubscriptions } from './application/use-cases/push-subscriptions.js';
import { RunNotificationJobs } from './application/use-cases/run-jobs.js';
import { SendDigest } from './application/use-cases/send-digest.js';
import { NotificationsDataModule } from './notifications-data.module.js';

const config = dep<AppConfig>(APP_CONFIG);
const events = dep<EventLogger>(PinoLogger);
const uow = dep<UnitOfWork>(UNIT_OF_WORK);
const clock = dep<Clock>(CLOCK);
const logger = dep<NotificationsLogger>(NOTIFICATIONS_LOGGER);
const notifications = dep<NotificationRepository>(NOTIFICATION_REPOSITORY);
const subscriptions = dep<PushSubscriptionRepository>(
  PUSH_SUBSCRIPTION_REPOSITORY,
);
const gateway = dep<PushGateway>(PUSH_GATEWAY);
const devices = dep<PushDeviceRepository>(PUSH_DEVICE_REPOSITORY);
const fcm = dep<FcmGateway>(FCM_GATEWAY);
const recipients = dep<Recipients>(RECIPIENTS);
const dispatcher = dep<Dispatcher>(Dispatcher);
const alerts = dep<EvaluateAlerts>(EvaluateAlerts);

@Module({
  controllers: [NotificationsController, NotificationJobsController],
  providers: [
    provide(
      UNIT_OF_WORK,
      [dep<TransactionRunner>(TransactionRunner)],
      (tx) => new TransactionalUnitOfWork(tx),
    ),
    { provide: CLOCK, useValue: new SystemClock() },
    { provide: ID_GENERATOR, useValue: new SystemClock() },
    provide(
      NOTIFICATIONS_LOGGER,
      [events],
      (l) => new PinoNotificationsLogger(l),
    ),
    provide(
      RECIPIENTS,
      [dep<AccountDirectoryService>(AccountDirectoryService)],
      (accounts) => new AccountRecipients(accounts),
    ),
    provide(
      STOCK_SOURCE,
      [
        dep<HouseholdScopeResolver>(HOUSEHOLD_SCOPE_RESOLVER),
        dep<CatalogDirectoryService>(CatalogDirectoryService),
        dep<InventoryDirectory>(InventoryDirectory),
      ],
      (...sources) => new InventoryStockSource(...sources),
    ),
    provide(
      PUSH_GATEWAY,
      [config, events],
      ({ vapid }, l) => new VapidPushGateway(vapid, l),
    ),
    provide(
      FCM_GATEWAY,
      [config, events],
      ({ fcmServiceAccount }, l) => new HttpFcmGateway(fcmServiceAccount, l),
    ),
    provide(
      NOTIFICATION_CHANNELS,
      [
        notifications,
        subscriptions,
        gateway,
        devices,
        fcm,
        logger,
        dep<EmailSender>(EMAIL_SENDER),
        config,
      ],
      (
        repo,
        subs,
        push,
        phones,
        native,
        log,
        email,
        { appUrl },
      ): NotificationChannel[] => [
        new InAppChannel(repo),
        new WebPushChannel(subs, push, log),
        new FcmChannel(phones, native, log),
        new EmailChannel(email, appUrl),
      ],
    ),
    construct(
      Dispatcher,
      dep<NotificationChannel[]>(NOTIFICATION_CHANNELS),
      uow,
      logger,
    ),
    construct(
      EvaluateAlerts,
      uow,
      recipients,
      dep<StockSource>(STOCK_SOURCE),
      notifications,
      dispatcher,
      clock,
      dep<IdGenerator>(ID_GENERATOR),
      logger,
    ),
    construct(ListNotifications, alerts, notifications),
    construct(CountUnread, alerts, notifications),
    construct(MarkNotificationRead, notifications, clock),
    construct(MarkAllNotificationsRead, notifications, clock),
    construct(
      ManagePushSubscriptions,
      uow,
      recipients,
      subscriptions,
      gateway,
      devices,
      fcm,
    ),
    construct(SendDigest, recipients, notifications, dispatcher, clock),
    construct(
      RunNotificationJobs,
      recipients,
      alerts,
      dep<SendDigest>(SendDigest),
      logger,
    ),
    construct(AlertsConsumer, dep<EventConsumers>(EventConsumers), alerts),
    construct(NotificationsFacade, alerts),
    { provide: DASHBOARD_ALERTS_REFRESH, useExisting: NotificationsFacade },
  ],
  exports: [NotificationsFacade, DASHBOARD_ALERTS_REFRESH],
})
export class NotificationsModule
  implements OnModuleInit, OnApplicationShutdown
{
  /** `imports` traz os módulos de conta e de catálogo da aplicação. */
  static withDeps(imports: DynamicModule[]): DynamicModule {
    return {
      module: NotificationsModule,
      imports: [NotificationsDataModule, InventoryLedgerModule, ...imports],
    };
  }

  constructor(
    private readonly errors: DomainErrorRegistry,
    @Inject(UNIT_OF_WORK) private readonly unit: TransactionalUnitOfWork,
  ) {}

  onModuleInit(): void {
    registerNotificationsErrors(this.errors);
  }

  onApplicationShutdown(): Promise<void> {
    return this.unit.settle();
  }
}
