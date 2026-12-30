import type { SxProps, Theme } from '@mui/material/styles';

export const appLayoutRootSx: SxProps<Theme> = {
  minHeight: '100dvh',
  bgcolor: 'background.default',
};

export const appLayoutToolbarSx: SxProps<Theme> = {
  minHeight: { xs: 56, sm: 64 },
};

export const appLayoutMainSx: SxProps<Theme> = {
  width: '100%',
  maxWidth: 960,
  mx: 'auto',
  px: { xs: 2, sm: 3 },
  py: { xs: 2, sm: 3 },
  pb: {
    xs: 'calc(64px + env(safe-area-inset-bottom) + 16px)',
    md: 3,
  },
};
