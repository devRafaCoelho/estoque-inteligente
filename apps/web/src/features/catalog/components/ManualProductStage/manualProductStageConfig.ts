import type { ProductFormValues } from '../../lib/productSchema';

export const MANUAL_PRODUCT_STAGE_CONFIG = {
  defaultValues: {
    name: '',
    category: 'grocery',
    quantity: '',
    unit: 'un',
    minQuantity: 1,
    avgUnitPrice: null,
    repurchaseDays: null,
    notes: '',
  } satisfies ProductFormValues,
};
