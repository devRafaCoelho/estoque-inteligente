import type { ShoppingOrigin } from '@estoque/contracts';
import type { ChipProps } from '@mui/material/Chip';

export type ChecklistStockStatus = 'out_of_stock' | 'low_stock' | 'in_stock';

export const SHOPPING_CHECKLIST_CONFIG: {
  stockStatusByOrigin: Partial<Record<ShoppingOrigin, ChecklistStockStatus>>;
  defaultStockStatus: ChecklistStockStatus;
  stockStatusColor: Record<ChecklistStockStatus, ChipProps['color']>;
} = {
  stockStatusByOrigin: {
    out_of_stock: 'out_of_stock',
    low_stock: 'low_stock',
  },
  defaultStockStatus: 'in_stock',
  stockStatusColor: {
    out_of_stock: 'error',
    low_stock: 'warning',
    in_stock: 'default',
  },
};
