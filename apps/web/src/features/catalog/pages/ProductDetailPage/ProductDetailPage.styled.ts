import type { SxProps, Theme } from '@mui/material/styles';
import type { StackProps } from '@mui/material/Stack';

export const pageStackSpacing = 2.5;

export const actionsRowSx = {
  direction: { xs: 'column', sm: 'row' },
} satisfies Pick<StackProps, 'direction'>;

export const actionsRowSpacing = 1.5;

export const quantityTitleSx = {
  fontWeight: 800,
  fontSize: { xs: '2.4rem', sm: '2.75rem' },
  letterSpacing: '-0.03em',
  lineHeight: 1.1,
  mb: 1,
} satisfies SxProps<Theme>;

export const notesSx = {
  mt: 1,
} satisfies SxProps<Theme>;

export const historyTitleSx = {
  mb: 1,
} satisfies SxProps<Theme>;

export const movementItemSx = {
  px: 0,
} satisfies SxProps<Theme>;
