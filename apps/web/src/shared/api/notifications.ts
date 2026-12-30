import {
  NotificationListResponseSchema,
  NotificationReadAllResponseSchema,
  NotificationResponseSchema,
  NotificationUnreadCountResponseSchema,
  PushConfigResponseSchema,
  type PushSubscribeRequest,
} from '@estoque/contracts';
import { api, seg } from '../api-client';
import { createCachedLoader } from '../lib/cached-loader';

const NOTIFICATIONS = '/api/notifications';
const listeners = new Set<() => void>();

/** Avisa quando a contagem de não lidas muda. Devolve o cancelamento. */
export function onUnreadNotificationsChanged(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const listNotifications = ({
  unreadOnly,
  limit,
}: { unreadOnly?: boolean; limit?: number } = {}) =>
  api.get(NOTIFICATIONS, NotificationListResponseSchema, {
    query: { unreadOnly, limit },
  });

const unread = createCachedLoader(() =>
  api.get(
    `${NOTIFICATIONS}/unread-count`,
    NotificationUnreadCountResponseSchema,
  ),
);
export const getUnreadNotificationsCount = (force = false) =>
  unread.load(force === true);

async function changed<T>(pending: Promise<T>) {
  const data = await pending;
  unread.clear();
  for (const listener of listeners) listener();
  return data;
}

export const markNotificationRead = (id: string) =>
  changed(
    api.post(
      `${NOTIFICATIONS}/${seg(id)}/read`,
      NotificationResponseSchema,
      {},
    ),
  );
export const markAllNotificationsRead = () =>
  changed(
    api.post(
      `${NOTIFICATIONS}/read-all`,
      NotificationReadAllResponseSchema,
      {},
    ),
  );

export const getPushConfig = () =>
  api.get(`${NOTIFICATIONS}/push/config`, PushConfigResponseSchema);
export const registerPushSubscription = (body: PushSubscribeRequest) =>
  api.post(`${NOTIFICATIONS}/push/subscribe`, PushConfigResponseSchema, body);
export const removePushSubscription = (endpoint: string) =>
  api.post(`${NOTIFICATIONS}/push/unsubscribe`, PushConfigResponseSchema, {
    endpoint,
  });
