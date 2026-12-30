import {
  SharedShoppingItemResponseSchema,
  SharedShoppingListResponseSchema,
  ShoppingShareCreateResponseSchema,
  ShoppingShareListResponseSchema,
  ShoppingShareRevokeResponseSchema,
  type SharedShoppingItemUpdateRequest,
} from '@estoque/contracts';
import { api, seg } from '../../../shared/api-client';

const SHARES = '/api/shopping-lists/shares';

/** Cria link compartilhável da lista ativa. */
export const createShoppingListShare = () =>
  api.post(SHARES, ShoppingShareCreateResponseSchema);

export const listShoppingListShares = () =>
  api.get(SHARES, ShoppingShareListResponseSchema);

export const revokeShoppingListShare = (shareId: string) =>
  api.delete(`${SHARES}/${seg(shareId)}`, ShoppingShareRevokeResponseSchema);

/** Lê lista compartilhada por token (rota pública). */
export const getSharedShoppingList = (token: string) =>
  api.get(`${SHARES}/public/${seg(token)}`, SharedShoppingListResponseSchema);

/** Marca/desmarca item na lista compartilhada; não altera o estoque. */
export const updateSharedShoppingListItem = (
  token: string,
  itemId: string,
  checked: boolean,
) =>
  api.patch(
    `${SHARES}/public/${seg(token)}/items/${seg(itemId)}`,
    SharedShoppingItemResponseSchema,
    { checked } satisfies SharedShoppingItemUpdateRequest,
  );
