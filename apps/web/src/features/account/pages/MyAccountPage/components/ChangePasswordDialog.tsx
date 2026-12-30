import type { PasswordChangeRequest } from '@estoque/contracts';
import { useZodForm } from '../../../../../shared/lib/form';
import Box from '@mui/material/Box';
import { useEffect } from 'react';
import FormDialog from '../../../../../shared/ui/common/FormDialog/FormDialog';
import PasswordTextField from '../../../../../shared/ui/form/PasswordTextField/PasswordTextField';
import { changePasswordSchema } from '../../../lib/accountSchema';
import { formFieldsStackSx } from '../../../../../shared/ui/styles/dialogStyles';
import {
  buildChangePasswordPayload,
  CHANGE_PASSWORD_FORM_DEFAULT_VALUES,
} from '../../../lib/accountForm';
import { isFilled } from '../../../../../shared/lib/formValidation';
import { CHANGE_PASSWORD_DIALOG_COPY } from '../myAccountCopy';

const FORM_ID = 'change-password-form';

export interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: PasswordChangeRequest) => void | Promise<void>;
  submitting?: boolean;
}

export default function ChangePasswordDialog({
  open,
  onClose,
  onSubmit,
  submitting = false,
}: ChangePasswordDialogProps) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useZodForm(changePasswordSchema, CHANGE_PASSWORD_FORM_DEFAULT_VALUES);

  useEffect(() => {
    if (open) {
      reset(CHANGE_PASSWORD_FORM_DEFAULT_VALUES);
    }
  }, [open, reset]);

  const loading = submitting || isSubmitting;
  const newPassword = watch('newPassword');
  const confirmPassword = watch('confirmPassword');
  const canSubmit =
    isDirty &&
    isFilled(newPassword) &&
    String(newPassword).length >= 8 &&
    isFilled(confirmPassword) &&
    String(newPassword) === String(confirmPassword);

  const handleDiscard = () => {
    reset(CHANGE_PASSWORD_FORM_DEFAULT_VALUES);
  };

  const handleFormSubmit = handleSubmit(async (data) => {
    await onSubmit(buildChangePasswordPayload(data));
  });

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      onDiscard={handleDiscard}
      title={CHANGE_PASSWORD_DIALOG_COPY.title}
      formId={FORM_ID}
      onSubmit={handleFormSubmit}
      isSubmitting={loading}
      cancelButtonLabel={CHANGE_PASSWORD_DIALOG_COPY.cancelar}
      submitLabel={CHANGE_PASSWORD_DIALOG_COPY.salvar}
      submitDisabled={!canSubmit}
      hasUnsavedChanges={isDirty}
      maxWidth="xs"
    >
      <Box sx={formFieldsStackSx}>
        <PasswordTextField
          label={CHANGE_PASSWORD_DIALOG_COPY.currentPassword}
          registerProps={register('currentPassword')}
          error={errors.currentPassword}
          helperText={errors.currentPassword?.message}
          autoComplete="current-password"
        />
        <PasswordTextField
          label={CHANGE_PASSWORD_DIALOG_COPY.newPassword}
          registerProps={register('newPassword')}
          error={errors.newPassword}
          helperText={errors.newPassword?.message}
          autoComplete="new-password"
        />
        <PasswordTextField
          label={CHANGE_PASSWORD_DIALOG_COPY.confirmPassword}
          registerProps={register('confirmPassword')}
          error={errors.confirmPassword}
          helperText={errors.confirmPassword?.message}
          autoComplete="new-password"
        />
      </Box>
    </FormDialog>
  );
}
