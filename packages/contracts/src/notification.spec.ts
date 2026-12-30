import { describe, expect, it } from 'vitest';
import {
  NotificationListQuerySchema,
  PushSubscribeRequestSchema,
  PushUnsubscribeRequestSchema,
} from './notification.js';

const subscription = (endpoint: string) => ({
  endpoint,
  expirationTime: null,
  keys: { p256dh: 'abc', auth: 'def' },
});

describe('notification contracts', () => {
  it('applies the legacy list defaults [CA-01]', () => {
    expect(NotificationListQuerySchema.parse({})).toEqual({
      unreadOnly: false,
      limit: 50,
    });
    expect(
      NotificationListQuerySchema.parse({ unreadOnly: 'true', limit: '10' }),
    ).toEqual({ unreadOnly: true, limit: 10 });
    expect(
      NotificationListQuerySchema.safeParse({ limit: '101' }).success,
    ).toBe(false);
  });

  it('accepts the bodies sent by the legacy web [CA-05]', () => {
    expect(
      PushSubscribeRequestSchema.safeParse(
        subscription('https://fcm.googleapis.com/fcm/send/abc'),
      ).success,
    ).toBe(true);
    expect(
      PushUnsubscribeRequestSchema.safeParse({
        endpoint: 'https://example.invalid/no-subscription',
      }).success,
    ).toBe(true);
  });

  it.each([
    'invalid',
    'http://push.example.com/1',
    'https://localhost/1',
    'https://127.0.0.1/1',
    'https://[::1]/1',
    'https://db.internal/1',
    'https://push.example.com:8443/1',
    'https://user@push.example.com/1',
  ])('rejects the push endpoint %s [CA-13]', (endpoint) => {
    expect(
      PushSubscribeRequestSchema.safeParse(subscription(endpoint)).success,
    ).toBe(false);
  });
});
