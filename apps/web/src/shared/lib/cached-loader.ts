const clearers = new Set<() => void>();

/** Cache em memória que também reaproveita a chamada em andamento. */
export function createCachedLoader<T>(fetcher: () => Promise<T>) {
  let cached: { value: T } | null = null;
  let pending: Promise<T> | null = null;

  function load(force = false): Promise<T> {
    if (!force && cached) return Promise.resolve(cached.value);
    if (!force && pending) return pending;
    const current: Promise<T> = Promise.resolve()
      .then(fetcher)
      .then((value) => {
        // Uma resposta iniciada antes de `clear` não volta para o cache.
        if (pending === current) cached = { value };
        return value;
      })
      .finally(() => {
        if (pending === current) pending = null;
      });
    pending = current;
    return current;
  }

  function clear() {
    cached = null;
    pending = null;
  }

  clearers.add(clear);
  return { load, clear };
}

export function onSessionCachesCleared(clear: () => void) {
  clearers.add(clear);
}

/** Limpa os caches ligados à sessão. */
export function clearSessionCaches() {
  for (const clear of clearers) clear();
}
