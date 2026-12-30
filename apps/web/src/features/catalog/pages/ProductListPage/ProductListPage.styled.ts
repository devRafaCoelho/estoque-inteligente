import type { SxProps, Theme } from '@mui/material/styles';

export const pageStackSpacing = 2;

export const searchRowSx = {
  display: 'flex',
  flexDirection: { xs: 'column', sm: 'row' },
  alignItems: 'stretch',
  gap: 1.5,
} satisfies SxProps<Theme>;

export const searchFieldSx = {
  flex: 1,
  minWidth: 0,
} satisfies SxProps<Theme>;

export const categoryFieldSx = {
  minWidth: { sm: 200 },
  maxWidth: { sm: 260 },
  width: { xs: '100%', sm: 240 },
  flexShrink: 0,
} satisfies SxProps<Theme>;

export const productListSpacing = 1.5;
