import { ignore } from '../native-errors';
import type { KeyValueStorage } from '.';

export interface PreferencesDriver {
  keys(): Promise<{ keys: string[] }>;
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
}

/** Leitura síncrona na memória; gravações vão em fila para o aparelho. */
export function createNativeStorage(
  driver: PreferencesDriver,
): KeyValueStorage {
  const values = new Map<string, string>();
  let queue: Promise<void> = Promise.resolve();
  const persist = (work: () => Promise<void>) => {
    queue = queue.then(work).catch(ignore);
  };

  return {
    async load() {
      await queue;
      const { keys } = await driver.keys();
      const entries = await Promise.all(
        keys.map(
          async (key) => [key, (await driver.get({ key })).value] as const,
        ),
      );
      values.clear();
      for (const [key, value] of entries) {
        if (value !== null) values.set(key, value);
      }
    },
    flush: () => queue,
    get: (key) => values.get(key) ?? null,
    set(key, value) {
      values.set(key, value);
      persist(() => driver.set({ key, value }));
    },
    remove(key) {
      values.delete(key);
      persist(() => driver.remove({ key }));
    },
  };
}
