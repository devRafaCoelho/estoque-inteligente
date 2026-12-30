import type { SxProps, Theme } from '@mui/material/styles';
import type { StackProps } from '@mui/material/Stack';
/** Estilos específicos da ShoppingListPage. */

export const shoppingListStackSpacing = 2.5;

export const listToolbarRowProps = {
  direction: { xs: 'column', sm: 'row' },
  spacing: 1,
  alignItems: { sm: 'center' },
  justifyContent: 'space-between',
} satisfies StackProps;

export const addSectionSpacing = 1.5;

export const actionButtonSx = {
  width: { xs: '100%', sm: 'auto' },
  alignSelf: { sm: 'flex-start' },
} satisfies SxProps<Theme>;

export const shareButtonDesktopSx = {
  display: { xs: 'none', md: 'inline-flex' },
} satisfies SxProps<Theme>;

export const shareButtonMobileSx = {
  display: { xs: 'inline-flex', md: 'none' },
  flex: '0 0 auto',
} satisfies SxProps<Theme>;

/** Estimativa + compartilhar (mobile/tablet) na mesma linha. */
export const estimateShareRowSx = {
  display: 'flex',
  flexDirection: { xs: 'column', sm: 'row' },
  alignItems: { xs: 'stretch', sm: 'center' },
  justifyContent: 'space-between',
  gap: 1,
  width: '100%',
} satisfies SxProps<Theme>;

export const spendBlockSpacing = 1.25;
