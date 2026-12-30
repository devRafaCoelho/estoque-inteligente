import { describe, expect, it } from 'vitest';
import { DashboardStatsResponseSchema } from './dashboard.js';

const empty = {
  stats: { total: 0, ok: 0, low: 0, out: 0, unreadNotifications: 0 },
  criticalProducts: [],
  recentAlerts: [],
};

describe('dashboard contracts', () => {
  it('accepts an empty dashboard', () => {
    expect(DashboardStatsResponseSchema.parse(empty)).toEqual(empty);
  });

  it('keeps the free-form alert payload', () => {
    const body = {
      ...empty,
      recentAlerts: [
        {
          id: 'n1',
          type: 'consumption_nudge',
          title: 'Arroz',
          body: 'Já usou?',
          productId: null,
          payload: { suggestedQuantity: 1, actions: ['consume'] },
          readAt: null,
          createdAt: '2026-12-29T12:00:00.000Z',
          unread: true,
        },
      ],
    };
    expect(DashboardStatsResponseSchema.parse(body)).toEqual(body);
  });
});
