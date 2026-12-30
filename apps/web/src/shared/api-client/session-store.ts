import { UserSchema, type User } from '@estoque/contracts';
import { storage } from '../../platform/storage';

const TOKEN_KEY = 'estoque_token';
const USER_KEY = 'estoque_user';

export const getToken = () => storage.get(TOKEN_KEY);
export const storeToken = (token: string) => storage.set(TOKEN_KEY, token);

export function getStoredUser(): User | null {
  try {
    const raw = storage.get(USER_KEY);
    return raw ? (UserSchema.safeParse(JSON.parse(raw)).data ?? null) : null;
  } catch {
    return null;
  }
}

export const storeUser = (user: User) =>
  storage.set(USER_KEY, JSON.stringify(user));

export function clearStoredSession() {
  storage.remove(TOKEN_KEY);
  storage.remove(USER_KEY);
}
