import type { ShoppingItem, ShoppingList } from '@estoque/contracts';
import { updateShoppingListItem } from '../../../shared/api/shopping';

type CheckableItem = Pick<ShoppingItem, 'id' | 'checked'>;

interface CheckableList {
  items: CheckableItem[];
  stats: ShoppingList['stats'];
}

/** Troca os itens da lista e recalcula `stats`. */
export function withItems<L extends CheckableList>(
  list: L,
  items: L['items'],
): L {
  const checked = items.filter((item) => item.checked).length;
  return {
    ...list,
    items,
    stats: { total: items.length, checked, pending: items.length - checked },
  };
}

/** Altera a marcação de um único item. */
export function withItemChecked<L extends CheckableList>(
  list: L,
  id: string,
  checked: boolean,
): L {
  return withItems(
    list,
    list.items.map((item) => (item.id === id ? { ...item, checked } : item)),
  );
}

interface ItemCheckSyncOptions {
  apply: (id: string, checked: boolean) => void;
  onError: (error: unknown) => void;
  /** Chamado quando não resta gravação pendente. */
  onSettled?: () => void;
  save?: (id: string, body: { checked: boolean }) => Promise<unknown>;
}

interface PendingCheck {
  /** Último valor aceito pelo servidor. */
  saved: boolean;
  desired: boolean;
}

/**
 * Grava marcações com atualização otimista. Gravações do mesmo item saem em
 * sequência; em falha, só aquele item volta ao último valor gravado.
 */
export function createItemCheckSync({
  apply,
  onError,
  onSettled,
  save = updateShoppingListItem,
}: ItemCheckSyncOptions) {
  const pending = new Map<string, PendingCheck>();

  return async function toggle(item: CheckableItem): Promise<void> {
    const { id } = item;
    const inFlight = pending.get(id);
    if (inFlight) {
      inFlight.desired = !inFlight.desired;
      apply(id, inFlight.desired);
      return;
    }

    const check: PendingCheck = { saved: item.checked, desired: !item.checked };
    pending.set(id, check);
    apply(id, check.desired);
    try {
      while (check.saved !== check.desired) {
        const checked = check.desired;
        await save(id, { checked });
        check.saved = checked;
      }
    } catch (error) {
      apply(id, check.saved);
      onError(error);
    } finally {
      pending.delete(id);
      if (!pending.size) onSettled?.();
    }
  };
}
