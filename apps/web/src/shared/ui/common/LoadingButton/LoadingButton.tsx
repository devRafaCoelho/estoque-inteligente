import CircularProgress from '@mui/material/CircularProgress';
import Button, { type ButtonProps } from '@mui/material/Button';
import type { SxProps, Theme } from '@mui/material/styles';
import { LOADING_BUTTON_CONFIG } from './loadingButtonConfig';

export interface LoadingButtonProps extends ButtonProps {
  loading?: boolean;
}

type SxArray = Extract<SxProps<Theme>, readonly unknown[]>;

const isSxArray = (sx: SxProps<Theme>): sx is SxArray => Array.isArray(sx);

const toSxArray = (sx?: SxProps<Theme>): SxArray => {
  if (!sx) return [];
  return isSxArray(sx) ? sx : [sx];
};

export default function LoadingButton({
  loading = false,
  children,
  disabled,
  startIcon,
  sx,
  ...props
}: LoadingButtonProps) {
  return (
    <Button
      disabled={disabled || loading}
      startIcon={loading ? undefined : startIcon}
      {...props}
      sx={[{ display: 'inline-flex', alignItems: 'center' }, ...toSxArray(sx)]}
    >
      {loading ? (
        <CircularProgress
          size={LOADING_BUTTON_CONFIG.progressSize}
          color="inherit"
        />
      ) : (
        children
      )}
    </Button>
  );
}
