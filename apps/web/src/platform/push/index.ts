import type { PushSubscribeRequest } from '@estoque/contracts';

export type PushAvailability =
  'ok' | 'unsupported' | 'ios_install_required' | 'denied';

/** Push nativo, identificado por um token do aparelho. */
export interface DevicePush {
  current(): string | null;
  register(): Promise<string>;
  /** Descarta o token e devolve o que estava em uso. */
  forget(): Promise<string | null>;
}

export interface PushService {
  /** Presente quando o push usa um token de aparelho. */
  device?: DevicePush;
  availability(): PushAvailability;
  /** No iOS, o Web Push só funciona com o app na Tela de Início. */
  requiresInstall(): boolean;
  requestPermission(): Promise<boolean>;
  subscribe(serverKey: string): Promise<PushSubscribeRequest>;
  /** Cancela a inscrição e devolve o endereço removido. */
  unsubscribe(): Promise<string | null>;
}

function decodeKey(base64url: string) {
  const padding = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing?.active) return existing;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                'Service worker ainda não está ativo. Recarregue a página e tente de novo.',
              ),
            ),
          8000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function createWebPush(): PushService {
  const supported = () =>
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  const requiresInstall = () => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return false;
    }
    const ios =
      /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    return ios && !standalone;
  };

  return {
    availability() {
      if (!supported()) return 'unsupported';
      if (requiresInstall()) return 'ios_install_required';
      return Notification.permission === 'denied' ? 'denied' : 'ok';
    },
    requiresInstall,
    requestPermission: async () =>
      (await Notification.requestPermission()) === 'granted',
    async subscribe(serverKey) {
      const { pushManager } = await registration();
      const subscription =
        (await pushManager.getSubscription()) ??
        (await pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeKey(serverKey),
        }));
      const { keys, expirationTime } = subscription.toJSON();
      return {
        endpoint: subscription.endpoint,
        expirationTime,
        keys: { p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' },
      };
    },
    async unsubscribe() {
      const { pushManager } = await registration();
      const subscription = await pushManager.getSubscription();
      if (!subscription) return null;
      await subscription.unsubscribe();
      return subscription.endpoint;
    },
  };
}
