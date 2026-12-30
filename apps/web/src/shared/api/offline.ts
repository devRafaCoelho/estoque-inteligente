import { useSyncExternalStore } from 'react';
import { connectivity } from '../../platform/network';
import { createListeners } from '../offline/store';
import { listProductCategories, listProducts, listStockUnits } from './catalog';
import { stockOutQueue } from './inventory';
import { getActiveShoppingList } from './shopping';

const RETRY_MS = 30_000;
const refreshed = createListeners();
let version = 0;

export const useQueuedStockOuts = () =>
  useSyncExternalStore(stockOutQueue.subscribe, stockOutQueue.list);

/** Muda quando os dados exibidos podem estar desatualizados. */
export const useDataVersion = () =>
  useSyncExternalStore(refreshed.subscribe, () => version);

function markStale() {
  version += 1;
  refreshed.emit();
}

/** Atualiza as cópias usadas sem conexão. */
export async function warmOfflineCache() {
  await Promise.allSettled([
    listProducts(),
    getActiveShoppingList(),
    listStockUnits(),
    listProductCategories(),
  ]);
}

let syncing: Promise<number> | null = null;

/** Quem chega durante uma rodada recebe 0, para o aviso sair uma vez só. */
export function syncOfflineQueue(): Promise<number> {
  if (syncing) return syncing.then(() => 0);
  syncing = (async () => {
    const synced = await stockOutQueue.sync();
    if (synced) {
      await warmOfflineCache();
      markStale();
    }
    return synced;
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

export async function reviewQueuedStockOut(id: string) {
  const { products } = await listProducts();
  return stockOutQueue.review(id, products);
}

/** Mantém cache e fila em dia enquanto a sessão estiver aberta. */
export function startOfflineSync(onSynced: (count: number) => void) {
  const attempt = async () => {
    const synced = await syncOfflineQueue().catch(() => 0);
    if (synced) onSynced(synced);
  };
  const hasPending = () =>
    stockOutQueue.list().some((entry) => entry.rejection === null);

  void attempt().then(() => {
    if (connectivity.isOnline()) void warmOfflineCache();
  });

  const stopWatching = connectivity.subscribe(() => {
    if (!connectivity.isOnline()) return;
    markStale();
    void attempt();
    void warmOfflineCache();
  });
  const timer = setInterval(() => {
    if (!connectivity.isOnline()) void warmOfflineCache();
    else if (hasPending()) void attempt();
  }, RETRY_MS);

  return () => {
    stopWatching();
    clearInterval(timer);
  };
}
