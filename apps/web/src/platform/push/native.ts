import { ignore } from '../native-errors';
import type { KeyValueStorage } from '../storage';
import type { PushService } from '.';

const TOKEN_KEY = 'estoque_push_token';
const TIMEOUT_MS = 15_000;
const FAILED = 'Não foi possível ativar as notificações neste aparelho.';

export interface PushDriver {
  requestPermission(): Promise<string>;
  /** Pede o token do FCM. */
  register(): Promise<string>;
  unregister(): Promise<void>;
}

export function createNativePush(
  driver: PushDriver,
  storage: KeyValueStorage,
  enabled: boolean,
  timeoutMs = TIMEOUT_MS,
): PushService {
  const register = () =>
    new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(FAILED)), timeoutMs);
      driver
        .register()
        .then(resolve, () => reject(new Error(FAILED)))
        .finally(() => clearTimeout(timer));
    });

  return {
    // A permissão pode mudar nos ajustes do Android; é conferida ao ativar.
    availability: () => (enabled ? 'ok' : 'unsupported'),
    requiresInstall: () => false,
    requestPermission: async () =>
      (await driver.requestPermission()) === 'granted',
    subscribe: () => Promise.reject(new Error(FAILED)),
    unsubscribe: async () => null,
    device: {
      current: () => storage.get(TOKEN_KEY),
      async register() {
        if (!enabled) throw new Error(FAILED);
        const token = await register();
        storage.set(TOKEN_KEY, token);
        return token;
      },
      async forget() {
        const token = storage.get(TOKEN_KEY);
        if (!token) return null;
        storage.remove(TOKEN_KEY);
        // Invalidar o token impede novas entregas mesmo se a API não responder.
        if (enabled) await driver.unregister().catch(ignore);
        return token;
      },
    },
  };
}

/** Só caminhos internos do app. */
export const notificationPath = (data: unknown): string => {
  const url: unknown =
    typeof data === 'object' && data !== null
      ? Reflect.get(data, 'url')
      : undefined;
  return typeof url === 'string' && /^\/(?![/\\])/.test(url)
    ? url
    : '/notificacoes';
};
