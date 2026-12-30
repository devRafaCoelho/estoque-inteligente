import type { SxProps, Theme } from '@mui/material/styles';

export const pageHeaderRowSx = {
  display: 'flex',
  flexDirection: { xs: 'column', sm: 'row' },
  alignItems: { xs: 'stretch', sm: 'center' },
  justifyContent: 'space-between',
  gap: 1.5,
} satisfies SxProps<Theme>;
