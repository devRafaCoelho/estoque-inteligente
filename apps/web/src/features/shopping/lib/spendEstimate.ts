import type {
  SharedShoppingList,
  ShoppingSpendEstimate,
} from '@estoque/contracts';
import { formatMoney } from '../../../shared/lib/money';
import { SHOPPING_LIST_PAGE_COPY } from '../pages/ShoppingListPage/shoppingListPageCopy';

export type SpendEstimate =
  ShoppingSpendEstimate | NonNullable<SharedShoppingList['spendEstimate']>;

export function spendEstimateLabel(estimate: SpendEstimate): string {
  const total = formatMoney(estimate.estimatedTotal);
  if (!estimate.isPartial) return SHOPPING_LIST_PAGE_COPY.spendEstimate(total);
  return SHOPPING_LIST_PAGE_COPY.spendEstimatePartial(
    total,
    'unpricedItemCount' in estimate ? estimate.unpricedItemCount : undefined,
  );
}
