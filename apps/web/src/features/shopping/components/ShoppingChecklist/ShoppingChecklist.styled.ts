import type { SxProps, Theme } from '@mui/material/styles';
/** Estilos do ShoppingChecklist. */

import { listItemSurfaceSx } from '../../../../shared/ui/styles/surfaceStyles';

export const checklistItemSx = (checked: boolean) =>
  ({
    display: 'flex',
    alignItems: 'center',
    gap: 1,
    px: 1.25,
    py: 1.25,
    minHeight: 52,
    ...listItemSurfaceSx,
    opacity: checked ? 0.55 : 1,
  }) satisfies SxProps<Theme>;

export const checklistCheckboxSx = {
  p: 0.5,
  flexShrink: 0,
} satisfies SxProps<Theme>;

export const checklistNameSx = (checked: boolean) =>
  ({
    flex: 1,
    minWidth: 0,
    textDecoration: checked ? 'line-through' : 'none',
  }) satisfies SxProps<Theme>;

export const checklistChipsRowSx = {
  flexShrink: 0,
  alignItems: 'center',
} satisfies SxProps<Theme>;
