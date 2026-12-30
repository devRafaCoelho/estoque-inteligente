import type { Product } from '@estoque/contracts';
import { useEffect, useState } from 'react';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import FormDialog from '../../../../shared/ui/common/FormDialog/FormDialog';
import { useZodForm } from '../../../../shared/lib/form';
import { consumeSchema } from '../../lib/productSchema';
import { formatQuantity } from '../../../../shared/lib/unitLabels';
import { isPositiveNumber } from '../../../../shared/lib/formValidation';
import { CONSUME_PRODUCT_DIALOG_COPY } from './consumeProductDialogCopy';
import { CONSUME_PRODUCT_DIALOG_CONFIG } from './consumeProductDialogConfig';
import { formStackSpacing } from './ConsumeProductDialog.styled';

const FORM_ID = 'consume-product-form';

export interface ConsumeProductDialogProps {
  open: boolean;
  onClose: () => void;
  product: Pick<Product, 'name' | 'quantity' | 'unit'> | null;
  /** Devolve `false` para manter o diálogo aberto após uma falha. */
  onConfirm: (quantity: number) => Promise<boolean>;
  initialQuantity?: number | null;
}

export default function ConsumeProductDialog({
  open,
  onClose,
  product,
  onConfirm,
  initialQuantity,
}: ConsumeProductDialogProps) {
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useZodForm(consumeSchema, {
    ...CONSUME_PRODUCT_DIALOG_CONFIG.defaultValues,
  });

  const quantity = watch('quantity');
  const canSubmit = isPositiveNumber(quantity);

  const suggested = Number(initialQuantity);
  const showUsualHint = Number.isFinite(suggested) && suggested > 0;
  const resolvedInitialQuantity = showUsualHint
    ? suggested
    : CONSUME_PRODUCT_DIALOG_CONFIG.defaultValues.quantity;

  useEffect(() => {
    if (open) {
      reset({ quantity: resolvedInitialQuantity });
    }
  }, [open, reset, resolvedInitialQuantity]);

  if (!product) return null;

  const handleDiscard = () => {
    reset({ quantity: resolvedInitialQuantity });
  };

  const handleFormSubmit = handleSubmit(async (values) => {
    setLoading(true);
    try {
      const confirmed = await onConfirm(Number(values.quantity));
      if (!confirmed) return;
      reset({ ...CONSUME_PRODUCT_DIALOG_CONFIG.defaultValues });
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
      title={`${CONSUME_PRODUCT_DIALOG_COPY.titlePrefix} ${product.name}`}
      formId={FORM_ID}
      onSubmit={handleFormSubmit}
      isSubmitting={loading}
      cancelButtonLabel={CONSUME_PRODUCT_DIALOG_COPY.cancel}
      submitLabel={CONSUME_PRODUCT_DIALOG_COPY.confirm}
      submitDisabled={!canSubmit}
      hasUnsavedChanges={isDirty}
      maxWidth={CONSUME_PRODUCT_DIALOG_CONFIG.maxWidth}
      submitStartIcon={null}
    >
      <Stack spacing={formStackSpacing}>
        <Typography variant="body2" color="text.secondary">
          {CONSUME_PRODUCT_DIALOG_COPY.currentStockPrefix}{' '}
          {formatQuantity(product.quantity, product.unit)}
        </Typography>
        {showUsualHint ? (
          <Typography variant="body2" color="text.secondary">
            {CONSUME_PRODUCT_DIALOG_COPY.usualHint(
              formatQuantity(suggested, product.unit),
            )}
          </Typography>
        ) : null}
        <TextField
          label={CONSUME_PRODUCT_DIALOG_COPY.quantityLabel}
          type="number"
          fullWidth
          inputProps={CONSUME_PRODUCT_DIALOG_CONFIG.quantityInputProps}
          error={Boolean(errors.quantity)}
          helperText={
            errors.quantity?.message ||
            CONSUME_PRODUCT_DIALOG_COPY.quantityHelper
          }
          {...register('quantity')}
        />
      </Stack>
    </FormDialog>
  );
}
