import type { SxProps, Theme } from '@mui/material/styles';
/** Estilos do ChatProposalCard. */

import { listItemSurfaceSx } from '../../../../shared/ui/styles/surfaceStyles';

export const proposalCardSx: SxProps<Theme> = {
  ...listItemSurfaceSx,
  mt: 1,
  px: 1.5,
  py: 1.25,
  maxWidth: '100%',
};

export const proposalCardTitleSx: SxProps<Theme> = {
  fontWeight: 700,
  mb: 0.35,
};

export const proposalCardBodySx: SxProps<Theme> = {
  color: 'text.secondary',
  mb: 1,
};

export const proposalItemListSx: SxProps<Theme> = {
  m: 0,
  pl: 2,
  mb: 1.25,
};

export const proposalItemSx: SxProps<Theme> = {
  typography: 'body2',
  color: 'text.primary',
};
