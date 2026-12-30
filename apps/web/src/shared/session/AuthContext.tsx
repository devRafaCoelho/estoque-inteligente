import type {
  LoginRequest,
  OAuthLinkResponse,
  OAuthRequest,
  RegisterRequest,
  SessionResponse,
  User,
} from '@estoque/contracts';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as account from '../api/account';
import {
  clearStoredSession,
  getStoredUser,
  getToken,
  storeToken,
  storeUser,
} from '../api-client/session-store';
import { clearSessionCaches } from '../lib/cached-loader';

export interface AuthState {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  booting: boolean;
  login(credentials: LoginRequest): Promise<SessionResponse>;
  register(body: RegisterRequest): Promise<SessionResponse>;
  loginWithGoogle(idToken: string): Promise<SessionResponse>;
  loginWithApple(body: OAuthRequest): Promise<SessionResponse>;
  linkGoogle(idToken: string): Promise<OAuthLinkResponse>;
  linkApple(body: OAuthRequest): Promise<OAuthLinkResponse>;
  logout(): void;
  clearSession(): void;
  updateSessionUser(user: User): void;
  refreshSessionUser(): Promise<User>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(getToken);
  const [user, setUser] = useState(getStoredUser);
  const [booting, setBooting] = useState(true);

  const updateSessionUser = useCallback((next: User) => {
    storeUser(next);
    setUser(next);
  }, []);

  const clearSession = useCallback(() => {
    clearStoredSession();
    clearSessionCaches();
    setToken(null);
    setUser(null);
  }, []);

  const refreshSessionUser = useCallback(async () => {
    const data = await account.getMe();
    updateSessionUser(data.user);
    return data.user;
  }, [updateSessionUser]);

  useEffect(() => {
    let active = true;
    const boot = getToken()
      ? refreshSessionUser().catch(clearSession)
      : Promise.resolve();
    void boot.finally(() => {
      if (active) setBooting(false);
    });
    return () => {
      active = false;
    };
  }, [refreshSessionUser, clearSession]);

  const value = useMemo<AuthState>(() => {
    const start = async (pending: Promise<SessionResponse>) => {
      const data = await pending;
      storeToken(data.token);
      setToken(data.token);
      updateSessionUser(data.user);
      return data;
    };
    const link = async (pending: Promise<OAuthLinkResponse>) => {
      const data = await pending;
      updateSessionUser(data.user);
      return data;
    };
    return {
      token,
      user,
      isAuthenticated: Boolean(token),
      booting,
      login: (body) => start(account.login(body)),
      register: (body) => start(account.register(body)),
      loginWithGoogle: (idToken) => start(account.loginWithGoogle({ idToken })),
      loginWithApple: (body) => start(account.loginWithApple(body)),
      linkGoogle: (idToken) => link(account.linkGoogle({ idToken })),
      linkApple: (body) => link(account.linkApple(body)),
      logout: clearSession,
      clearSession,
      updateSessionUser,
      refreshSessionUser,
    };
  }, [
    token,
    user,
    booting,
    clearSession,
    updateSessionUser,
    refreshSessionUser,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return context;
}
