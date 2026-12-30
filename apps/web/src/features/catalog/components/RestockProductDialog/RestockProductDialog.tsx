import type { Product } from '@estoque/contracts';
import { useEffect, useState } from 'react';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import FormDialog from '../../../../shared/ui/common/FormDialog/FormDialog';
import { useZodForm } from '../../../../shared/lib/form';
import { restockSchema } from '../../lib/productSchema';
import { formatQuantity } from '../../../../shared/lib/unitLabels';
import { isPositiveNumber } from '../../../../shared/lib/formValidation';
import { RESTOCK_PRODUCT_DIALOG_COPY } from './restockProductDialogCopy';
import { RESTOCK_PRODUCT_DIALOG_CONFIG } from './restockProductDialogConfig';
import { formStackSpacing } from './RestockProductDialog.styled';

const FORM_ID = 'restock-product-form';

export interface RestockProductDialogProps {
  open: boolean;
  onClose: () => void;
  product: Pick<Product, 'name' | 'quantity' | 'unit'> | null;
  onConfirm: (quantity: number, unitPrice: number | null) => Promise<boolean>;
}

export default function RestockProductDialog({
  open,
  onClose,
  product,
  onConfirm,
}: RestockProductDialogProps) {
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useZodForm(restockSchema, {
    ...RESTOCK_PRODUCT_DIALOG_CONFIG.defaultValues,
  });

  const quantity = watch('quantity');
  const canSubmit = isPositiveNumber(quantity);

  useEffect(() => {
    if (open) {
      reset({ ...RESTOCK_PRODUCT_DIALOG_CONFIG.defaultValues });
    }
  }, [open, reset]);

  if (!product) return null;

  const handleDiscard = () => {
    reset({ ...RESTOCK_PRODUCT_DIALOG_CONFIG.defaultValues });
  };

  const handleFormSubmit = handleSubmit(async (values) => {
    setLoading(true);
    try {
      const priceRaw = values.unitPrice;
      const unitPrice =
        priceRaw === '' || priceRaw == null ? null : Number(priceRaw);
      const confirmed = await onConfirm(
        Number(values.quantity),
        unitPrice != null && Number.isFinite(unitPrice) ? unitPrice : null,
      );
      if (!confirmed) return;
      reset({ ...RESTOCK_PRODUCT_DIALOG_CONFIG.defaultValues });
      onClose();
    } finally {
      setLoading(false);
    }
  });

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      onDiscard={handleDiscard}
      title={`${RESTOCK_PRODUCT_DIALOG_COPY.titlePrefix} ${product.name}`}
      formId={FORM_ID}
      onSubmit={handleFormSubmit}
      isSubmitting={loading}
      cancelButtonLabel={RESTOCK_PRODUCT_DIALOG_COPY.cancel}
      submitLabel={RESTOCK_PRODUCT_DIALOG_COPY.confirm}
      submitDisabled={!canSubmit}
      hasUnsavedChanges={isDirty}
      maxWidth={RESTOCK_PRODUCT_DIALOG_CONFIG.maxWidth}
      submitStartIcon={null}
    >
      <Stack spacing={formStackSpacing}>
        <Typography variant="body2" color="text.secondary">
          {RESTOCK_PRODUCT_DIALOG_COPY.currentStockPrefix}{' '}
          {formatQuantity(product.quantity, product.unit)}
        </Typography>
        <TextField
          label={RESTOCK_PRODUCT_DIALOG_COPY.quantityLabel}
          type="number"
          fullWidth
          inputProps={RESTOCK_PRODUCT_DIALOG_CONFIG.quantityInputProps}
          error={Boolean(errors.quantity)}
          helperText={
            errors.quantity?.message ||
            RESTOCK_PRODUCT_DIALOG_COPY.quantityHelper
          }
          {...register('quantity')}
        />
        <TextField
          label={RESTOCK_PRODUCT_DIALOG_COPY.unitPriceLabel}
          type="number"
          fullWidth
          inputProps={RESTOCK_PRODUCT_DIALOG_CONFIG.unitPriceInputProps}
          error={Boolean(errors.unitPrice)}
          helperText={errors.unitPrice?.message}
          {...register('unitPrice')}
        />
      </Stack>
    </FormDialog>
  );
}
