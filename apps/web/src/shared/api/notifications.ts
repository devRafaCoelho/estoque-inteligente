import {
  NotificationListResponseSchema,
  NotificationReadAllResponseSchema,
  NotificationResponseSchema,
  NotificationUnreadCountResponseSchema,
  PushConfigResponseSchema,
  type PushConfigResponse,
  type PushSubscribeRequest,
} from '@estoque/contracts';
import { platform, type DevicePush } from '../../platform';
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

const deviceRoute = (path: string, token: string) =>
  api.post(`${NOTIFICATIONS}/push/devices${path}`, PushConfigResponseSchema, {
    token,
  });

/** `null` quando o servidor não oferece o push desta plataforma. */
export async function enablePush(
  config: PushConfigResponse,
): Promise<PushConfigResponse | null> {
  const { device } = platform.push;
  if (device) {
    if (!config.fcmSupported) return null;
    return deviceRoute('', await device.register());
  }
  if (!config.supported || !config.vapidPublicKey) return null;
  return registerPushSubscription(
    await platform.push.subscribe(config.vapidPublicKey),
  );
}

export async function disablePush(
  fallbackEndpoint: string,
): Promise<PushConfigResponse> {
  const { device } = platform.push;
  if (device) {
    return deviceRoute('/remove', (await device.forget()) ?? 'none');
  }
  return removePushSubscription(
    (await platform.push.unsubscribe()) ?? fallbackEndpoint,
  );
}

/** O FCM pode trocar o token; reenvia o atual ao abrir o app. */
export async function refreshDevicePush(device: DevicePush) {
  const previous = device.current();
  if (!previous) return;
  const token = await device.register();
  if (token === previous) return;
  await deviceRoute('', token);
  await deviceRoute('/remove', previous);
}

/** Chamar antes de apagar a sessão, enquanto o token de acesso existe. */
export function releaseDevicePush() {
  const device = platform.push.device;
  const token = device?.current();
  if (!device || !token) return;
  deviceRoute('/remove', token).catch(() => {});
  void device.forget();
}
