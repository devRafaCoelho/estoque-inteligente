import { z, type ZodType } from 'zod';
import { storage, type KeyValueStorage } from '../../platform/storage';
import { isTransientError } from '../api-client/errors';
import { getStoredUser } from '../api-client/session-store';
import { onSessionCachesCleared } from '../lib/cached-loader';
import { readJson } from './store';

const KEY = 'estoque_offline_cache';
const CacheSchema = z.object({
  owner: z.string(),
  entries: z.record(z.string(), z.unknown()),
});

interface ReadCacheDeps {
  storage: KeyValueStorage;
  owner: () => string | null;
}

/** Última cópia das leituras da pessoa conectada. */
export function createReadCache(deps: ReadCacheDeps) {
  let generation = 0;

  const entriesOf = (owner: string) => {
    const cache = readJson(deps.storage, KEY, CacheSchema);
    return cache?.owner === owner ? cache.entries : {};
  };

  function read<T>(name: string, schema: ZodType<T>): T | null {
    const owner = deps.owner();
    if (!owner) return null;
    const value = entriesOf(owner)[name];
    if (value === undefined) return null;
    return schema.safeParse(value).data ?? null;
  }

  function write(name: string, value: unknown) {
    const owner = deps.owner();
    if (!owner) return;
    try {
      deps.storage.set(
        KEY,
        JSON.stringify({
          owner,
          entries: { ...entriesOf(owner), [name]: value },
        }),
      );
    } catch {
      // Sem espaço, o app segue sem a cópia.
    }
  }

  function update<T>(
    name: string,
    schema: ZodType<T>,
    change: (value: T) => T,
  ) {
    const value = read(name, schema);
    if (value !== null) write(name, change(value));
  }

  /**
   * Busca na rede e guarda a resposta. Só uma falha transitória usa a cópia.
   */
  async function through<T>(
    name: string,
    schema: ZodType<T>,
    fetcher: () => Promise<T>,
    fallback: () => T | null = () => read(name, schema),
  ): Promise<T> {
    const started = generation;
    const owner = deps.owner();
    try {
      const value = await fetcher();
      if (started === generation && owner === deps.owner()) {
        write(name, value);
      }
      return value;
    } catch (error) {
      const cached = isTransientError(error) ? fallback() : null;
      if (cached === null) throw error;
      return cached;
    }
  }

  function clear() {
    generation += 1;
    deps.storage.remove(KEY);
  }

  return { read, write, update, through, clear };
}

export const readCache = createReadCache({
  storage,
  owner: () => getStoredUser()?.id ?? null,
});
onSessionCachesCleared(readCache.clear);
