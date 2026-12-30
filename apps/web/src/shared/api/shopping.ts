import {
  ShoppingItemAddResponseSchema,
  ShoppingItemDeleteResponseSchema,
  ShoppingItemResponseSchema,
  ShoppingListResponseSchema,
  ShoppingSuggestionsResponseSchema,
  type ShoppingItemAddRequestSchema,
  type ShoppingItemUpdateRequest,
  type ShoppingViewMode,
} from '@estoque/contracts';
import { api, seg, type Body } from '../api-client';

const LISTS = '/api/shopping-lists';

export const getActiveShoppingList = () =>
  api.get(`${LISTS}/active`, ShoppingListResponseSchema);
export const previewShoppingListSuggestions = (mode = 'rules') =>
  api.get(`${LISTS}/suggestions-preview`, ShoppingSuggestionsResponseSchema, {
    query: { mode },
  });
export const generateShoppingList = (mode: 'rules' = 'rules') =>
  api.post(`${LISTS}/generate`, ShoppingListResponseSchema, { mode });
export const setShoppingListViewMode = (viewMode: ShoppingViewMode) =>
  api.patch(`${LISTS}/view-mode`, ShoppingListResponseSchema, { viewMode });
export const addShoppingListItem = (
  body: Body<typeof ShoppingItemAddRequestSchema>,
) => api.post(`${LISTS}/items`, ShoppingItemAddResponseSchema, body);
export const updateShoppingListItem = (
  id: string,
  body: ShoppingItemUpdateRequest,
) => api.patch(`${LISTS}/items/${seg(id)}`, ShoppingItemResponseSchema, body);
export const deleteShoppingListItem = (id: string) =>
  api.delete(`${LISTS}/items/${seg(id)}`, ShoppingItemDeleteResponseSchema);
export const clearShoppingListItems = () =>
  api.delete(`${LISTS}/items`, ShoppingListResponseSchema);
