import CancelIcon from '@mui/icons-material/Cancel';
import CloseIcon from '@mui/icons-material/Close';
import SaveIcon from '@mui/icons-material/Save';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog, { type DialogProps } from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import {
  cancelConfirmDialogSx,
  dialogActionsSx,
  dialogContentSx,
  dialogTitleSx,
  responsiveDialogSx,
} from '../../styles/dialogStyles';
import { refreshMuiInputNotches } from '../../../lib/refreshMuiInputNotches';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';
import LoadingButton from '../LoadingButton/LoadingButton';
import { FORM_DIALOG_COPY } from './formDialogCopy';

export interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  onDiscard?: () => void;
  title: ReactNode;
  closeAriaLabel?: string;
  formId: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isSubmitting?: boolean;
  cancelButtonLabel: ReactNode;
  submitLabel: ReactNode;
  cancelConfirmTitle?: ReactNode;
  cancelConfirmMessage?: ReactNode;
  cancelConfirmContinueLabel?: ReactNode;
  cancelConfirmButtonLabel?: ReactNode;
  submitDisabled?: boolean;
  hasUnsavedChanges?: boolean;
  /** `null` remove o ícone padrão. */
  submitStartIcon?: ReactNode;
  maxWidth?: DialogProps['maxWidth'];
  children?: ReactNode;
}

/** Shell de dialog para formulários (header e footer fixos; conteúdo com scroll). */
export default function FormDialog({
  open,
  onClose,
  onDiscard,
  title,
  closeAriaLabel = FORM_DIALOG_COPY.closeAriaLabel,
  formId,
  onSubmit,
  isSubmitting,
  cancelButtonLabel,
  submitLabel,
  cancelConfirmTitle = FORM_DIALOG_COPY.cancelConfirmTitle,
  cancelConfirmMessage = FORM_DIALOG_COPY.cancelConfirmMessage,
  cancelConfirmContinueLabel = FORM_DIALOG_COPY.cancelConfirmContinueLabel,
  cancelConfirmButtonLabel = FORM_DIALOG_COPY.cancelConfirmButtonLabel,
  submitDisabled = false,
  hasUnsavedChanges = true,
  submitStartIcon,
  maxWidth = 'sm',
  children,
}: FormDialogProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const confirmClose = useCallback(() => {
    setConfirmingCancel(false);
    onDiscard?.();
    onClose();
  }, [onClose, onDiscard]);

  const requestCancel = useCallback(() => {
    if (hasUnsavedChanges) {
      setConfirmingCancel(true);
      return;
    }
    confirmClose();
  }, [hasUnsavedChanges, confirmClose]);

  const handleDialogClose = useCallback<NonNullable<DialogProps['onClose']>>(
    (_event, reason) => {
      if (reason === 'backdropClick' || reason === 'escapeKeyDown') {
        requestCancel();
      }
    },
    [requestCancel],
  );

  return (
    <>
      <Dialog
        open={open}
        onClose={handleDialogClose}
        scroll="paper"
        fullScreen={isMobile}
        maxWidth={maxWidth}
        fullWidth
        sx={responsiveDialogSx(isMobile)}
        slotProps={{
          transition: { onEntered: refreshMuiInputNotches },
        }}
      >
        <DialogTitle sx={dialogTitleSx(isMobile)}>
          {title}
          <IconButton
            type="button"
            size="small"
            onClick={requestCancel}
            aria-label={closeAriaLabel}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={dialogContentSx}>
          <Box component="form" onSubmit={onSubmit} noValidate id={formId}>
            {children}
          </Box>
        </DialogContent>

        <DialogActions sx={dialogActionsSx}>
          <Button
            type="button"
            variant="outlined"
            color="error"
            startIcon={<CancelIcon />}
            onClick={requestCancel}
          >
            {cancelButtonLabel}
          </Button>
          <LoadingButton
            type="submit"
            form={formId}
            variant="contained"
            startIcon={
              submitStartIcon === undefined ? <SaveIcon /> : submitStartIcon
            }
            loading={isSubmitting}
            disabled={submitDisabled}
          >
            {submitLabel}
          </LoadingButton>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={open && confirmingCancel}
        onClose={() => setConfirmingCancel(false)}
        title={cancelConfirmTitle}
        description={cancelConfirmMessage}
        onConfirm={confirmClose}
        cancelLabel={cancelConfirmContinueLabel}
        confirmLabel={cancelConfirmButtonLabel}
        sx={cancelConfirmDialogSx}
      />
    </>
  );
}
