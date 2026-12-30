import type { SxProps, Theme } from '@mui/material/styles';

export const sharedPageRootSx = {
  minHeight: '100dvh',
  bgcolor: 'background.default',
  px: { xs: 2, sm: 3 },
  py: { xs: 2.5, sm: 4 },
} satisfies SxProps<Theme>;

export const sharedPageInnerSx = {
  width: '100%',
  maxWidth: 560,
  mx: 'auto',
} satisfies SxProps<Theme>;

export const sharedBrandSx = {
  fontWeight: 800,
  letterSpacing: '-0.02em',
  color: 'primary.main',
  mb: 0.5,
} satisfies SxProps<Theme>;
