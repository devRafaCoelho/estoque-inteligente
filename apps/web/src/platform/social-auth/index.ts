export interface SocialCredential {
  idToken: string;
  fullName: string | null;
}

/** O provedor respondeu sem credencial. */
export class MissingCredentialError extends Error {}

export interface GoogleHandlers {
  onCredential(credential: SocialCredential): void;
  onMissing(): void;
}

export interface GoogleAuth {
  /**
   * `widget`: o provedor desenha o próprio botão em `mount`.
   * `prompt`: a tela chama `signIn`.
   */
  mode: 'widget' | 'prompt';
  mount(container: HTMLElement, handlers: GoogleHandlers): Promise<() => void>;
  signIn(): Promise<SocialCredential | null>;
}

export interface AppleAuth {
  prepare(): Promise<void>;
  /** `null` quando a pessoa cancela. */
  signIn(): Promise<SocialCredential | null>;
}

/** `null` quando o provedor não está configurado. */
export interface SocialAuthService {
  google: GoogleAuth | null;
  apple: AppleAuth | null;
}

interface GoogleId {
  initialize(config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    auto_select: boolean;
    cancel_on_tap_outside: boolean;
  }): void;
  renderButton(container: HTMLElement, options: Record<string, unknown>): void;
}
export interface AppleResponse {
  authorization?: { id_token?: string };
  user?: { name?: { firstName?: string; lastName?: string } };
}
interface AppleId {
  auth: {
    init(config: Record<string, unknown>): void;
    signIn(): Promise<AppleResponse>;
  };
}
const sdk = () =>
  window as Window & {
    google?: { accounts?: { id?: GoogleId } };
    AppleID?: AppleId;
  };

const scripts = new Map<string, Promise<void>>();
function loadScript(src: string): Promise<void> {
  let pending = scripts.get(src);
  if (!pending) {
    pending = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scripts.delete(src);
        script.remove();
        reject(new Error('Falha ao carregar o login social'));
      };
      document.head.appendChild(script);
    });
    scripts.set(src, pending);
  }
  return pending;
}

export function createWebGoogle(clientId: string): GoogleAuth {
  let initialized = false;
  let active: GoogleHandlers | null = null;
  return {
    mode: 'widget',
    async mount(container, handlers) {
      if (!sdk().google?.accounts?.id) {
        await loadScript('https://accounts.google.com/gsi/client');
      }
      const id = sdk().google?.accounts?.id;
      if (!id) throw new Error('Google Identity indisponível');
      if (!initialized) {
        id.initialize({
          client_id: clientId,
          callback: ({ credential }) =>
            credential
              ? active?.onCredential({ idToken: credential, fullName: null })
              : active?.onMissing(),
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        initialized = true;
      }
      active = handlers;
      container.replaceChildren();
      id.renderButton(container, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        width: 384,
      });
      return () => {
        // A desmontagem de uma tela não desliga o botão da seguinte.
        if (active === handlers) active = null;
        container.replaceChildren();
      };
    },
    signIn: async () => null,
  };
}

export function toAppleCredential(response: AppleResponse): SocialCredential {
  const idToken = response.authorization?.id_token;
  if (!idToken) throw new MissingCredentialError();
  const name = response.user?.name;
  const fullName = [name?.firstName, name?.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  return { idToken, fullName: fullName || null };
}

export function createWebApple(
  clientId: string,
  redirectURI: string,
): AppleAuth {
  const api = () => {
    const apple = sdk().AppleID;
    if (!apple) throw new Error('Login da Apple indisponível');
    return apple.auth;
  };
  return {
    async prepare() {
      if (!sdk().AppleID) {
        await loadScript(
          'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js',
        );
      }
      api().init({
        clientId,
        scope: 'name email',
        redirectURI,
        usePopup: true,
      });
    },
    async signIn() {
      let response: AppleResponse;
      try {
        response = await api().signIn();
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'error' in error &&
          error.error === 'popup_closed_by_user'
        ) {
          return null;
        }
        throw error;
      }
      return toAppleCredential(response);
    },
  };
}

export function createWebSocialAuth(env: {
  VITE_GOOGLE_CLIENT_ID?: string;
  VITE_APPLE_CLIENT_ID?: string;
  VITE_APPLE_REDIRECT_URI?: string;
}): SocialAuthService {
  return {
    google: env.VITE_GOOGLE_CLIENT_ID
      ? createWebGoogle(env.VITE_GOOGLE_CLIENT_ID)
      : null,
    apple: env.VITE_APPLE_CLIENT_ID
      ? createWebApple(
          env.VITE_APPLE_CLIENT_ID,
          env.VITE_APPLE_REDIRECT_URI || window.location.origin,
        )
      : null,
  };
}
