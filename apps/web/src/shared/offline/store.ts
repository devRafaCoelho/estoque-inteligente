import type { ZodType } from 'zod';
import type { KeyValueStorage } from '../../platform/storage';

export function readJson<T>(
  storage: KeyValueStorage,
  key: string,
  schema: ZodType<T>,
): T | null {
  try {
    const raw = storage.get(key);
    return raw ? (schema.safeParse(JSON.parse(raw)).data ?? null) : null;
  } catch {
    return null;
  }
}

export function createListeners() {
  const listeners = new Set<() => void>();
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    emit() {
      for (const listener of [...listeners]) listener();
    },
  };
}
