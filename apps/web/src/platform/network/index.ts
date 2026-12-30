export interface NetworkEvents {
  initiallyOnline: boolean;
  listen(handler: (online: boolean) => void): void;
}

export interface Connectivity {
  isOnline(): boolean;
  /** Informa se a última chamada à API obteve resposta. */
  report(reachable: boolean): void;
  subscribe(listener: () => void): () => void;
}

/** Estado da conexão, alimentado pelo sistema e pelas chamadas à API. */
export function createConnectivity(events: NetworkEvents): Connectivity {
  let online = events.initiallyOnline;
  const listeners = new Set<() => void>();
  const report = (next: boolean) => {
    if (next === online) return;
    online = next;
    for (const listener of [...listeners]) listener();
  };
  events.listen(report);
  return {
    isOnline: () => online,
    report,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

// Os mesmos eventos valem na web e na WebView do Android.
export const connectivity = createConnectivity(
  typeof window === 'undefined'
    ? { initiallyOnline: true, listen: () => {} }
    : {
        initiallyOnline: navigator.onLine,
        listen(handler) {
          window.addEventListener('online', () => handler(true));
          window.addEventListener('offline', () => handler(false));
        },
      },
);
