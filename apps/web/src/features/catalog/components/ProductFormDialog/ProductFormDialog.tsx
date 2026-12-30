import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useEffect } from 'react';
import { Controller } from 'react-hook-form';
import FormDialog from '../../../../shared/ui/common/FormDialog/FormDialog';
import MoneyTextField from '../../../../shared/ui/form/MoneyTextField/MoneyTextField';
import ProductCategorySelectField from '../../../../shared/ui/form/ProductCategorySelectField';
import StockUnitSelectField from '../../../../shared/ui/form/StockUnitSelectField';
import { useZodForm } from '../../../../shared/lib/form';
import {
  keepNumberInput,
  keepOptionalNumberInput,
  PRODUCT_FORM_DEFAULT_VALUES,
} from '../../lib/productForm';
import { productSchema, type ProductFormValues } from '../../lib/productSchema';
import { formFieldsStackSx } from '../../../../shared/ui/styles/dialogStyles';
import { fullWidthFieldSx } from '../../../../shared/ui/styles/formStyles';
import {
  isFilled,
  isNonNegativeNumber,
} from '../../../../shared/lib/formValidation';
import {
  PRODUCT_FORM_DIALOG_CONFIG,
  PRODUCT_FORM_DIALOG_COPY,
} from './productFormDialogConfig';
import { quantityUnitRowSx, unitFieldSx } from './ProductFormDialog.styled';

export interface ProductFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: ProductFormValues) => void | Promise<void>;
  initialValues?: ProductFormValues;
  isEditing?: boolean;
  /** Sobrescreve o rótulo do botão principal. */
  submitLabel?: string;
  quantityHelper?: string;
}

export default function ProductFormDialog({
  open,
  onClose,
  onSubmit,
  initialValues = PRODUCT_FORM_DEFAULT_VALUES,
  isEditing = false,
  submitLabel,
  quantityHelper,
}: ProductFormDialogProps) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useZodForm(productSchema, initialValues);

  useEffect(() => {
    if (open) {
      reset(initialValues);
    }
  }, [open, initialValues, reset]);

  const watched = watch();
  const requiredFilled =
    isFilled(watched.name) &&
    isFilled(watched.category) &&
    isFilled(watched.unit) &&
    isNonNegativeNumber(watched.quantity) &&
    isNonNegativeNumber(watched.minQuantity);
  const canSubmit = isEditing ? requiredFilled && isDirty : requiredFilled;

  const handleDiscard = () => {
    reset(initialValues);
  };

  const handleFormSubmit = handleSubmit(async (values) => {
    await onSubmit(values);
  });

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      onDiscard={handleDiscard}
      title={
        isEditing
          ? PRODUCT_FORM_DIALOG_COPY.editTitle
          : PRODUCT_FORM_DIALOG_COPY.createTitle
      }
      formId={PRODUCT_FORM_DIALOG_CONFIG.formId}
      onSubmit={handleFormSubmit}
      isSubmitting={isSubmitting}
      cancelButtonLabel={PRODUCT_FORM_DIALOG_COPY.cancel}
      submitLabel={
        submitLabel ||
        (isEditing
          ? PRODUCT_FORM_DIALOG_COPY.updateStage
          : PRODUCT_FORM_DIALOG_COPY.addToStage)
      }
      submitDisabled={!canSubmit}
      hasUnsavedChanges={isDirty}
      maxWidth={PRODUCT_FORM_DIALOG_CONFIG.maxWidth}
    >
      <Box sx={formFieldsStackSx}>
        <TextField
          label={PRODUCT_FORM_DIALOG_COPY.nameLabel}
          fullWidth
          autoFocus
          required
          error={Boolean(errors.name)}
          helperText={errors.name?.message}
          {...register('name')}
        />
        <Controller
          name="category"
          control={control}
          render={({ field }) => (
            <ProductCategorySelectField
              label={PRODUCT_FORM_DIALOG_COPY.categoryLabel}
              value={field.value ?? ''}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={Boolean(errors.category)}
              helperText={errors.category?.message}
              required
            />
          )}
        />
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="flex-start"
          sx={quantityUnitRowSx}
        >
          <TextField
            label={PRODUCT_FORM_DIALOG_COPY.quantityLabel}
            type="number"
            fullWidth
            required
            inputProps={PRODUCT_FORM_DIALOG_CONFIG.quantityInputProps}
            error={Boolean(errors.quantity)}
            helperText={errors.quantity?.message || quantityHelper}
            {...register('quantity', { setValueAs: keepNumberInput })}
          />
          <Box sx={unitFieldSx}>
            <Controller
              name="unit"
              control={control}
              render={({ field }) => (
                <StockUnitSelectField
                  label={PRODUCT_FORM_DIALOG_COPY.unitLabel}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={Boolean(errors.unit)}
                  helperText={errors.unit?.message}
                  required
                />
              )}
            />
          </Box>
        </Stack>
        <TextField
          label={PRODUCT_FORM_DIALOG_COPY.minQuantityLabel}
          type="number"
          fullWidth
          required
          inputProps={PRODUCT_FORM_DIALOG_CONFIG.minQuantityInputProps}
          error={Boolean(errors.minQuantity)}
          helperText={errors.minQuantity?.message}
          {...register('minQuantity', { setValueAs: keepNumberInput })}
        />
        <Controller
          name="avgUnitPrice"
          control={control}
          render={({ field }) => (
            <MoneyTextField
              label={PRODUCT_FORM_DIALOG_COPY.avgUnitPriceLabel}
              value={field.value}
              onChange={(next) => field.onChange(next === '' ? null : next)}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={Boolean(errors.avgUnitPrice)}
              helperText={
                errors.avgUnitPrice?.message ||
                PRODUCT_FORM_DIALOG_COPY.avgUnitPriceHelper
              }
            />
          )}
        />
        <TextField
          label={PRODUCT_FORM_DIALOG_COPY.repurchaseDaysLabel}
          type="number"
          fullWidth
          inputProps={PRODUCT_FORM_DIALOG_CONFIG.repurchaseDaysInputProps}
          error={Boolean(errors.repurchaseDays)}
          helperText={
            errors.repurchaseDays?.message ||
            PRODUCT_FORM_DIALOG_COPY.repurchaseDaysHelper
          }
          {...register('repurchaseDays', {
            setValueAs: keepOptionalNumberInput,
          })}
        />
        <TextField
          label={PRODUCT_FORM_DIALOG_COPY.notesLabel}
          multiline
          minRows={2}
          fullWidth
          sx={fullWidthFieldSx}
          {...register('notes')}
        />
      </Box>
    </FormDialog>
  );
}
