import { ignore, pluginError } from '../native-errors';
import {
  MissingCredentialError,
  type GoogleAuth,
  type SocialAuthService,
} from '.';

export interface GoogleDriver {
  initialize(webClientId: string): Promise<void>;
  login(): Promise<{ idToken: string | null; name: string | null }>;
  logout(): Promise<void>;
}

export function createNativeGoogle(
  webClientId: string,
  driver: GoogleDriver,
): GoogleAuth {
  let ready: Promise<void> | null = null;
  return {
    mode: 'prompt',
    mount: async () => ignore,
    async signIn() {
      ready ??= driver.initialize(webClientId).catch((error: unknown) => {
        ready = null;
        throw error;
      });
      await ready;
      let result: Awaited<ReturnType<GoogleDriver['login']>>;
      try {
        result = await driver.login();
      } catch (error) {
        const { code, message } = pluginError(error);
        if (code === 'USER_CANCELLED' || /cancel/i.test(message)) return null;
        throw new Error(
          'Não foi possível entrar com o Google. Tente de novo.',
          { cause: error },
        );
      }
      // Não guarda o token no plugin; o próximo login oferece a escolha da conta.
      await driver.logout().catch(ignore);
      if (!result.idToken) throw new MissingCredentialError();
      return { idToken: result.idToken, fullName: result.name };
    },
  };
}

/** O login da Apple fica fora do app Android (ADR-0035). */
export const createNativeSocialAuth = (
  webClientId: string | undefined,
  driver: GoogleDriver,
): SocialAuthService => ({
  google: webClientId ? createNativeGoogle(webClientId, driver) : null,
  apple: null,
});
