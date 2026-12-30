import { describe, expect, it } from 'vitest';
import { resolveNotificationCtaLabel } from './components/NotificationCard/notificationCardConfig';
import { NOTIFICATION_CARD_COPY } from './components/NotificationCard/notificationCardCopy';
import type { NotificationSource } from './lib/notificationPayload';
import {
  NOTIFICATION_ACTIONS,
  NOTIFICATION_DESTINATION,
  buildStockOutDraftText,
  isUsualConsumeNotification,
  resolveNotificationDestination,
  resolveSuggestedQuantity,
} from './lib/resolveNotificationDestination';

const ctaLabels = {
  usual: NOTIFICATION_CARD_COPY.registerUsualStockOut,
  stockOut: NOTIFICATION_CARD_COPY.registerStockOut,
  product: NOTIFICATION_CARD_COPY.openProduct,
};

const productAlert = (type: string, productId: string): NotificationSource => ({
  type,
  productId,
  payload: { action: NOTIFICATION_ACTIONS.openProduct, productId },
});

describe('resolveNotificationDestination [CA-05]', () => {
  it('opens the product for low_stock', () => {
    const notification = productAlert('low_stock', 'p1');
    const dest = resolveNotificationDestination(notification);
    expect(dest?.kind).toBe(NOTIFICATION_DESTINATION.product);
    expect(dest?.path).toBe('/produtos/p1');
    expect(resolveNotificationCtaLabel(notification, ctaLabels)).toBe(
      'Ver produto',
    );
  });

  it('opens the product for out_of_stock', () => {
    const notification = productAlert('out_of_stock', 'p-out');
    const dest = resolveNotificationDestination(notification);
    expect(dest?.kind).toBe(NOTIFICATION_DESTINATION.product);
    expect(dest?.path).toBe('/produtos/p-out');
  });

  it('opens the product for repurchase_reminder', () => {
    const notification = productAlert('repurchase_reminder', 'p-rep');
    const dest = resolveNotificationDestination(notification);
    expect(dest?.kind).toBe(NOTIFICATION_DESTINATION.product);
    expect(dest?.path).toBe('/produtos/p-rep');
    expect(resolveNotificationCtaLabel(notification, ctaLabels)).toBe(
      'Ver produto',
    );
  });

  it('opens the stock-out page with a draft for multi-item open_quick_consume', () => {
    const notification: NotificationSource = {
      type: 'missing_consumption',
      productId: null,
      payload: {
        action: NOTIFICATION_ACTIONS.openQuickConsume,
        productIds: ['a', 'b', 'c'],
        items: [
          { name: 'Sabonete em barra', suggestedQuantity: 2 },
          { name: 'Banana prata', suggestedQuantity: 1 },
          { name: 'Tomate' },
        ],
      },
    };
    const draft = 'dê baixa em 2 Sabonete em barra, 1 Banana prata e 1 Tomate';
    const dest = resolveNotificationDestination(notification);
    expect(dest?.kind).toBe(NOTIFICATION_DESTINATION.stockOut);
    expect(dest?.path).toBe('/baixa');
    expect(dest?.state?.draftText).toBe(draft);
    expect(buildStockOutDraftText(notification)).toBe(draft);
    expect(resolveNotificationCtaLabel(notification, ctaLabels)).toBe(
      'Registrar baixa usual',
    );
  });

  it('opens the quick consume dialog with quantity for quick_consume_usual', () => {
    const notification: NotificationSource = {
      type: 'missing_consumption',
      productId: 'p2',
      payload: {
        action: NOTIFICATION_ACTIONS.quickConsumeUsual,
        productId: 'p2',
        productIds: ['p2'],
        suggestedQuantity: 1.5,
        unit: 'kg',
        items: [{ name: 'Arroz', suggestedQuantity: 1.5, unit: 'kg' }],
      },
    };
    expect(resolveSuggestedQuantity(notification)).toBe(1.5);
    expect(isUsualConsumeNotification(notification)).toBe(true);
    const dest = resolveNotificationDestination(notification);
    expect(dest?.kind).toBe(NOTIFICATION_DESTINATION.quickConsume);
    expect(dest?.path).toBe('/produtos/p2?baixa=1&qty=1.5');
    expect(dest?.state?.suggestedQuantity).toBe(1.5);
    expect(dest?.state?.unit).toBe('kg');
    expect(resolveNotificationCtaLabel(notification, ctaLabels)).toBe(
      'Registrar baixa usual',
    );
  });

  it('opens the usual consume flow for legacy open_quick_consume with quantity', () => {
    const notification: NotificationSource = {
      type: 'consumption_nudge',
      productId: 'p3',
      payload: {
        action: NOTIFICATION_ACTIONS.openQuickConsume,
        productId: 'p3',
        productIds: ['p3'],
        suggestedQuantity: 2,
        unit: 'un',
      },
    };
    const dest = resolveNotificationDestination(notification);
    expect(dest?.kind).toBe(NOTIFICATION_DESTINATION.quickConsume);
    expect(dest?.path).toBe('/produtos/p3?baixa=1&qty=2');
    expect(isUsualConsumeNotification(notification)).toBe(true);
  });

  it('opens the stock-out page without a draft for a generic nudge', () => {
    const notification: NotificationSource = {
      type: 'consumption_nudge',
      productId: null,
      payload: {
        action: NOTIFICATION_ACTIONS.openQuickConsume,
        nudgeDays: 5,
        productsWithStock: 3,
      },
    };
    const dest = resolveNotificationDestination(notification);
    expect(dest?.kind).toBe(NOTIFICATION_DESTINATION.stockOut);
    expect(dest?.path).toBe('/baixa');
    expect(dest?.state).toBeUndefined();
    expect(resolveNotificationCtaLabel(notification, ctaLabels)).toBe(
      'Registrar baixa',
    );
  });

  it('ignores malformed payload fields and keeps the valid ones', () => {
    const notification: NotificationSource = {
      type: 'missing_consumption',
      productId: null,
      payload: {
        action: 42,
        productIds: 'a',
        unit: null,
        items: [null, { name: 'Arroz', suggestedQuantity: '2', unit: null }],
      },
    };
    const dest = resolveNotificationDestination(notification);
    expect(dest?.kind).toBe(NOTIFICATION_DESTINATION.stockOut);
    expect(dest?.state?.draftText).toBe('dê baixa em 2 Arroz');
  });
});
