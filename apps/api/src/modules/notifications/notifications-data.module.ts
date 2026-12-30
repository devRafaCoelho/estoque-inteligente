import { Module } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { ACCOUNT_DELETION_HOOKS } from '../account/account-deletion.hook.js';
import { PUSH_SUBSCRIPTIONS_READER } from '../account/push-subscriptions.reader.js';
import { NotificationsData } from './adapters/in/notifications-data.js';
import { PrismaNotificationRepository } from './adapters/out/persistence/prisma-notification-repository.js';
import { PrismaPushDeviceRepository } from './adapters/out/persistence/prisma-push-device-repository.js';
import { PrismaPushSubscriptionRepository } from './adapters/out/persistence/prisma-push-subscription-repository.js';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from './application/ports/notification-repository.js';
import {
  PUSH_DEVICE_REPOSITORY,
  type PushDeviceRepository,
} from './application/ports/push-devices.js';
import {
  PUSH_SUBSCRIPTION_REPOSITORY,
  type PushSubscriptionRepository,
} from './application/ports/push-subscription-repository.js';

/** Persistência das notificações, sem depender de `account`. */
@Module({
  providers: [
    {
      provide: NOTIFICATION_REPOSITORY,
      inject: [TransactionRunner],
      useFactory: (tx: TransactionRunner) =>
        new PrismaNotificationRepository(tx),
    },
    {
      provide: PUSH_SUBSCRIPTION_REPOSITORY,
      inject: [TransactionRunner],
      useFactory: (tx: TransactionRunner) =>
        new PrismaPushSubscriptionRepository(tx),
    },
    {
      provide: PUSH_DEVICE_REPOSITORY,
      inject: [TransactionRunner],
      useFactory: (tx: TransactionRunner) => new PrismaPushDeviceRepository(tx),
    },
    {
      provide: NotificationsData,
      inject: [
        NOTIFICATION_REPOSITORY,
        PUSH_SUBSCRIPTION_REPOSITORY,
        PUSH_DEVICE_REPOSITORY,
      ],
      useFactory: (
        notifications: NotificationRepository,
        subscriptions: PushSubscriptionRepository,
        devices: PushDeviceRepository,
      ) => new NotificationsData(notifications, subscriptions, devices),
    },
    { provide: PUSH_SUBSCRIPTIONS_READER, useExisting: NotificationsData },
    {
      provide: ACCOUNT_DELETION_HOOKS,
      inject: [NotificationsData],
      useFactory: (data: NotificationsData) => [data],
    },
  ],
  exports: [
    NOTIFICATION_REPOSITORY,
    PUSH_SUBSCRIPTION_REPOSITORY,
    PUSH_DEVICE_REPOSITORY,
    PUSH_SUBSCRIPTIONS_READER,
    ACCOUNT_DELETION_HOOKS,
  ],
})
export class NotificationsDataModule {}
