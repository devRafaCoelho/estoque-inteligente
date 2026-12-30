import {
  NOTIFICATION_ACTIONS,
  NOTIFICATION_CARD_CONFIG,
  NOTIFICATION_TYPES,
} from '../../lib/notificationConstants';
import {
  readNotificationPayload,
  type NotificationSource,
} from '../../lib/notificationPayload';
import {
  isQuickConsumeAction,
  isUsualConsumeNotification,
} from '../../lib/resolveNotificationDestination';

export { NOTIFICATION_ACTIONS, NOTIFICATION_CARD_CONFIG, NOTIFICATION_TYPES };

export type NotificationTone = 'error' | 'warning' | 'primary' | 'default';

export interface NotificationCtaLabels {
  usual: string;
  stockOut: string;
  product: string;
}

export function resolveNotificationTone(
  type: string | null | undefined,
): NotificationTone {
  switch (type) {
    case NOTIFICATION_TYPES.outOfStock:
      return 'error';
    case NOTIFICATION_TYPES.lowStock:
    case NOTIFICATION_TYPES.repurchase:
      return 'warning';
    case NOTIFICATION_TYPES.consumptionNudge:
    case NOTIFICATION_TYPES.missingConsumption:
      return 'primary';
    default:
      return 'default';
  }
}

export function isConsumptionNudge(notification: NotificationSource): boolean {
  return (
    notification.type === NOTIFICATION_TYPES.consumptionNudge ||
    notification.type === NOTIFICATION_TYPES.missingConsumption ||
    isQuickConsumeAction(readNotificationPayload(notification).action)
  );
}

/** Label do CTA principal do card (baixa usual vs baixa genérica vs produto). */
export function resolveNotificationCtaLabel(
  notification: NotificationSource,
  labels: NotificationCtaLabels,
): string | null {
  if (isUsualConsumeNotification(notification)) return labels.usual;
  if (isConsumptionNudge(notification)) return labels.stockOut;
  if (notification.productId) return labels.product;
  return null;
}
