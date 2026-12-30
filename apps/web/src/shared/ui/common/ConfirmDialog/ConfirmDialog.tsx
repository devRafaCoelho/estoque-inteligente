import Button, { type ButtonProps } from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme, type SxProps, type Theme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import LoadingButton from '../LoadingButton/LoadingButton';
import { cancelConfirmDialogActionsSx } from '../../styles/dialogStyles';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  onConfirm: () => void;
  confirmLoading?: boolean;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  confirmColor?: ButtonProps['color'];
  sx?: SxProps<Theme>;
}

/**
 * Diálogo de confirmação genérico (descarte, exclusão, cancelamento, etc.).
 * Em tablet/mobile os botões ficam em coluna com fullWidth (padrão Neoenergia).
 */
export default function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  onConfirm,
  confirmLoading = false,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  confirmColor = 'error',
  sx,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const isCompact = useMediaQuery(theme.breakpoints.down('md'));

  return (
    <Dialog
      open={open}
      onClose={confirmLoading ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      sx={sx}
    >
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2">{description}</Typography>
      </DialogContent>
      <DialogActions sx={cancelConfirmDialogActionsSx} disableSpacing>
        <Button
          variant="outlined"
          onClick={onClose}
          disabled={confirmLoading}
          fullWidth={isCompact}
        >
          {cancelLabel}
        </Button>
        <LoadingButton
          color={confirmColor}
          variant="contained"
          loading={confirmLoading}
          onClick={onConfirm}
          fullWidth={isCompact}
        >
          {confirmLabel}
        </LoadingButton>
      </DialogActions>
    </Dialog>
  );
}
