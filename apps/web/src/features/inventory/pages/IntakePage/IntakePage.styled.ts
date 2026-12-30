import type { SxProps, Theme } from '@mui/material/styles';
/** Estilos específicos da IntakePage (reutiliza pageStyles quando possível). */

import { listItemSurfaceSx } from '../../../../shared/ui/styles/surfaceStyles';

export const intakeFormStackSpacing = 2.5;

export const draftsSectionSpacing = 1.25;

export const draftsHeaderRowSx = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
} satisfies SxProps<Theme>;

export const draftsHeaderTitleRowSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  minWidth: 0,
} satisfies SxProps<Theme>;

export const draftsHeaderIconSx = {
  color: 'text.secondary',
  fontSize: 22,
} satisfies SxProps<Theme>;

export const draftsHeaderTitleSx = {
  mb: 0,
  fontWeight: 700,
} satisfies SxProps<Theme>;

export const draftItemSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: 1.5,
  py: 1.25,
  ...listItemSurfaceSx,
  cursor: 'pointer',
  transition: 'border-color 0.15s ease',
  '&:hover': {
    borderColor: 'primary.main',
  },
} satisfies SxProps<Theme>;

export const draftItemBodySx = {
  flex: 1,
  minWidth: 0,
} satisfies SxProps<Theme>;

export const draftItemMetaSx = {
  mt: 0.25,
} satisfies SxProps<Theme>;

export const voiceHintSx = {
  px: 0.25,
} satisfies SxProps<Theme>;

export const textModeStackSpacing = 2.5;
