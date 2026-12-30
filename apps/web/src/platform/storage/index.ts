/** Armazenamento de chave e valor da sessão, com leitura síncrona. */
export interface KeyValueStorage {
  /** Carrega os valores antes da primeira renderização. */
  load(): Promise<void>;
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  /** Aguarda as gravações pendentes chegarem ao aparelho. */
  flush?(): Promise<void>;
}

export function createMemoryStorage(): KeyValueStorage {
  const values = new Map<string, string>();
  return {
    load: async () => {},
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
  };
}

/** Na web, a sessão dura enquanto a aba estiver aberta. */
export function createWebStorage(backing: Storage): KeyValueStorage {
  return {
    load: async () => {},
    get: (key) => backing.getItem(key),
    set: (key, value) => backing.setItem(key, value),
    remove: (key) => backing.removeItem(key),
  };
}

let active: KeyValueStorage =
  typeof sessionStorage === 'undefined'
    ? createMemoryStorage()
    : createWebStorage(sessionStorage);

/** Troca a implementação antes da primeira renderização. */
export function replaceStorage(next: KeyValueStorage) {
  active = next;
}

export const storage: KeyValueStorage = {
  load: () => active.load(),
  get: (key) => active.get(key),
  set: (key, value) => active.set(key, value),
  remove: (key) => active.remove(key),
  flush: async () => active?.flush?.(),
};
