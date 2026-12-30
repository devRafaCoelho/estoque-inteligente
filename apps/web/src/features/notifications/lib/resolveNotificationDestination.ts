import {
  NOTIFICATION_ACTIONS,
  NOTIFICATION_CARD_CONFIG,
} from './notificationConstants';
import {
  readNotificationPayload,
  resolveSuggestedUnit,
  type NotificationSource,
} from './notificationPayload';

export { NOTIFICATION_ACTIONS };

export const NOTIFICATION_DESTINATION = {
  product: 'product',
  stockOut: 'stock_out',
  quickConsume: 'quick_consume',
} as const;

export type NotificationDestinationKind =
  (typeof NOTIFICATION_DESTINATION)[keyof typeof NOTIFICATION_DESTINATION];

/** Estado levado na navegação para a tela de destino. */
export interface NotificationDestinationState {
  suggestedQuantity?: number;
  unit?: string | null;
  draftText?: string;
  usualConsume?: boolean;
}

export interface NotificationDestination {
  kind: NotificationDestinationKind;
  path: string;
  productId?: string;
  state?: NotificationDestinationState;
}

const { types, actions } = NOTIFICATION_CARD_CONFIG;
const CONSUMPTION_TYPES = new Set<string>([
  types.consumptionNudge,
  types.missingConsumption,
]);
const QUICK_CONSUME_ACTIONS = new Set<string | null | undefined>([
  actions.openQuickConsume,
  actions.quickConsumeUsual,
]);

function positiveQuantity(value: number | string | undefined): number | null {
  const quantity = Number(value);
  return Number.isFinite(quantity) && quantity > 0 ? quantity : null;
}

/** Quantidade sugerida no payload (top-level ou primeiro item com qty). */
export function resolveSuggestedQuantity(
  notification: NotificationSource,
): number | null {
  const payload = readNotificationPayload(notification);
  const top = positiveQuantity(payload.suggestedQuantity);
  if (top !== null) return top;

  for (const item of payload.items) {
    const itemQty = positiveQuantity(item.suggestedQuantity);
    if (itemQty !== null) return itemQty;
  }
  return null;
}

/** Há alguma quantidade usual no payload (topo ou itens). */
export function hasSuggestedUsualQuantity(
  notification: NotificationSource,
): boolean {
  return resolveSuggestedQuantity(notification) != null;
}

/** CTA de baixa usual (F3-1.3): action nova ou nudge com quantidade sugerida. */
export function isUsualConsumeNotification(
  notification: NotificationSource,
): boolean {
  const { action } = readNotificationPayload(notification);
  if (action === actions.quickConsumeUsual) return true;
  if (
    !QUICK_CONSUME_ACTIONS.has(action) &&
    !CONSUMPTION_TYPES.has(notification.type)
  ) {
    return false;
  }
  return hasSuggestedUsualQuantity(notification);
}

/** Action de payload é fluxo de baixa rápida (Fase 2 ou 3). */
export function isQuickConsumeAction(
  action: string | null | undefined,
): boolean {
  return QUICK_CONSUME_ACTIONS.has(action);
}

function formatSuggestedQty(value: number | string | undefined): string {
  return String(positiveQuantity(value) ?? 1);
}

/** Texto inicial para `/baixa` a partir dos itens do nudge. */
export function buildStockOutDraftText(
  notification: NotificationSource,
): string | null {
  const { items } = readNotificationPayload(notification);

  const parts = items
    .map((item) => {
      const name = (item.name || '').trim();
      if (!name) return null;
      const qty = formatSuggestedQty(item.suggestedQuantity ?? 1);
      return `${qty} ${name}`;
    })
    .filter((part) => part !== null);

  if (!parts.length) return null;
  if (parts.length === 1) return `dê baixa em ${parts[0]}`;
  if (parts.length === 2) return `dê baixa em ${parts[0]} e ${parts[1]}`;
  return `dê baixa em ${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`;
}

function buildQuickConsumePath(
  productId: string,
  suggestedQuantity: number | null,
): string {
  const params = new URLSearchParams({ baixa: '1' });
  if (suggestedQuantity != null) {
    params.set('qty', String(suggestedQuantity));
  }
  return `/produtos/${productId}?${params.toString()}`;
}

function buildQuickConsumeDestination(
  notification: NotificationSource,
  productId: string | null | undefined,
  suggestedQuantity: number | null,
): NotificationDestination {
  const payload = readNotificationPayload(notification);
  const ids = payload.productIds.filter(Boolean);

  if (productId && ids.length <= 1) {
    return {
      kind: NOTIFICATION_DESTINATION.quickConsume,
      path: buildQuickConsumePath(productId, suggestedQuantity),
      productId,
      state:
        suggestedQuantity != null
          ? { suggestedQuantity, unit: resolveSuggestedUnit(notification) }
          : undefined,
    };
  }

  const draftText = buildStockOutDraftText(notification);
  return {
    kind: NOTIFICATION_DESTINATION.stockOut,
    path: '/baixa',
    state: draftText ? { draftText } : undefined,
  };
}

/**
 * Destino de navegação a partir de `payload.action` (com fallbacks).
 * Compatível com actions Fase 2 (`open_product`, `open_quick_consume`)
 * e Fase 3 (`quick_consume_usual`).
 */
export function resolveNotificationDestination(
  notification: NotificationSource | null | undefined,
): NotificationDestination | null {
  if (!notification) return null;

  const payload = readNotificationPayload(notification);
  const action = payload.action;
  const productId =
    payload.productId ||
    notification.productId ||
    (payload.productIds.length === 1 ? payload.productIds[0] : null);
  const suggestedQuantity = resolveSuggestedQuantity(notification);

  if (isQuickConsumeAction(action)) {
    return buildQuickConsumeDestination(
      notification,
      productId,
      suggestedQuantity,
    );
  }

  if (action === actions.openProduct && productId) {
    return {
      kind: NOTIFICATION_DESTINATION.product,
      path: `/produtos/${productId}`,
      productId,
    };
  }

  // Fallbacks por tipo (payload.action ausente ou legado)
  if (CONSUMPTION_TYPES.has(notification.type)) {
    return buildQuickConsumeDestination(
      notification,
      productId,
      suggestedQuantity,
    );
  }

  if (productId) {
    return {
      kind: NOTIFICATION_DESTINATION.product,
      path: `/produtos/${productId}`,
      productId,
    };
  }

  return null;
}

export function isNotificationNavigable(
  notification: NotificationSource | null | undefined,
): boolean {
  return Boolean(resolveNotificationDestination(notification));
}
