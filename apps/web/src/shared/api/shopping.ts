import {
  ShoppingItemAddResponseSchema,
  ShoppingItemDeleteResponseSchema,
  ShoppingItemResponseSchema,
  ShoppingListResponseSchema,
  ShoppingSuggestionsResponseSchema,
  type ShoppingItemAddRequestSchema,
  type ShoppingItemUpdateRequest,
  type ShoppingList,
  type ShoppingListResponse,
  type ShoppingViewMode,
} from '@estoque/contracts';
import { api, seg, type Body } from '../api-client';
import { readCache } from '../offline/read-cache';

const LISTS = '/api/shopping-lists';

const CACHED_LIST = 'shopping';

const fetchActive = () =>
  readCache.through(CACHED_LIST, ShoppingListResponseSchema, () =>
    api.get(`${LISTS}/active`, ShoppingListResponseSchema),
  );

async function remember<T extends { list: ShoppingList }>(
  pending: Promise<T>,
): Promise<T> {
  const data = await pending;
  readCache.write(CACHED_LIST, { list: data.list });
  return data;
}

async function refreshAfter<T>(pending: Promise<T>): Promise<T> {
  const data = await pending;
  fetchActive().catch(() => {});
  return data;
}

export const getActiveShoppingList = (): Promise<ShoppingListResponse> =>
  fetchActive();
export const previewShoppingListSuggestions = (mode = 'rules') =>
  api.get(`${LISTS}/suggestions-preview`, ShoppingSuggestionsResponseSchema, {
    query: { mode },
  });
export const generateShoppingList = (mode: 'rules' = 'rules') =>
  remember(api.post(`${LISTS}/generate`, ShoppingListResponseSchema, { mode }));
export const setShoppingListViewMode = (viewMode: ShoppingViewMode) =>
  remember(
    api.patch(`${LISTS}/view-mode`, ShoppingListResponseSchema, { viewMode }),
  );
export const addShoppingListItem = (
  body: Body<typeof ShoppingItemAddRequestSchema>,
) => remember(api.post(`${LISTS}/items`, ShoppingItemAddResponseSchema, body));
export const updateShoppingListItem = (
  id: string,
  body: ShoppingItemUpdateRequest,
) =>
  refreshAfter(
    api.patch(`${LISTS}/items/${seg(id)}`, ShoppingItemResponseSchema, body),
  );
export const deleteShoppingListItem = (id: string) =>
  refreshAfter(
    api.delete(`${LISTS}/items/${seg(id)}`, ShoppingItemDeleteResponseSchema),
  );
export const clearShoppingListItems = () =>
  remember(api.delete(`${LISTS}/items`, ShoppingListResponseSchema));
