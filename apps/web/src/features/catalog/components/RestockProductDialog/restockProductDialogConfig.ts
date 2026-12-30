import type { DialogProps } from '@mui/material/Dialog';
import { nonNegativeDecimalInputProps } from '../../../../shared/lib/numberInput';
import type { RestockFormValues } from '../../lib/productSchema';

export const RESTOCK_PRODUCT_DIALOG_CONFIG = {
  maxWidth: 'xs' as const satisfies DialogProps['maxWidth'],
  defaultValues: {
    quantity: 1,
    unitPrice: '',
  } satisfies RestockFormValues,
  quantityInputProps: nonNegativeDecimalInputProps(),
  unitPriceInputProps: nonNegativeDecimalInputProps(),
};
