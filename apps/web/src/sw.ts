/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope;

const DEFAULT_URL = '/notificacoes';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const asRecord = (value: unknown): Record<string, unknown> =>
  isRecord(value) ? value : {};

const asText = (value: unknown): string =>
  typeof value === 'string' ? value : '';

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

self.addEventListener('push', (event) => {
  const payload = asRecord(event.data?.json?.());
  const title = asText(payload.title) || 'Estoque Inteligente';
  const options: NotificationOptions = {
    body: asText(payload.body),
    tag: asText(payload.tag) || undefined,
    data: payload.data || { url: DEFAULT_URL },
    icon: '/pwa-192.png',
    badge: '/pwa-192.png',
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = asText(asRecord(event.notification?.data).url) || DEFAULT_URL;
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        const matched = clients.find((client) => 'focus' in client);
        if (matched) {
          matched.navigate(url);
          return matched.focus();
        }
        return self.clients.openWindow(url);
      }),
  );
});
