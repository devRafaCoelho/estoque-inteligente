import type { DialogProps } from '@mui/material/Dialog';
import { nonNegativeDecimalInputProps } from '../../../../shared/lib/numberInput';
import type { ConsumeFormValues } from '../../lib/productSchema';

export const CONSUME_PRODUCT_DIALOG_CONFIG = {
  maxWidth: 'xs' as const satisfies DialogProps['maxWidth'],
  defaultValues: {
    quantity: 1,
  } satisfies ConsumeFormValues,
  quantityInputProps: nonNegativeDecimalInputProps(),
};
