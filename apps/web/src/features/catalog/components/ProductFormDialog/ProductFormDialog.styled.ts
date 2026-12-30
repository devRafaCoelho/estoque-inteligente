import type { SxProps, Theme } from '@mui/material/styles';

export const quantityUnitRowSx = {
  width: '100%',
} satisfies SxProps<Theme>;

export const unitFieldSx = {
  minWidth: 120,
  flexShrink: 0,
  width: { xs: '40%', sm: 150 },
} satisfies SxProps<Theme>;
