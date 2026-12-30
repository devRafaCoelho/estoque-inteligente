import type { SxProps, Theme } from '@mui/material/styles';
/**
 * Estilos compartilhados entre páginas (cabeçalhos, loading, toolbars).
 */

import { listItemSurfaceSx } from './surfaceStyles';

export const pageLoadingBoxSx = {
  display: 'grid',
  placeItems: 'center',
  py: 8,
} satisfies SxProps<Theme>;

export const pageLoadingCompactSx = {
  display: 'grid',
  placeItems: 'center',
  py: 6,
} satisfies SxProps<Theme>;

export const pageHeaderSectionSx = {
  mb: 0,
} satisfies SxProps<Theme>;

export const pageHeaderTitleSx = {
  fontWeight: 800,
} satisfies SxProps<Theme>;

export const pageHeaderSubtitleSx = {
  color: 'text.secondary',
} satisfies SxProps<Theme>;

/**
 * Cabeçalho voltar + título + subtítulo.
 * A seta fica alinhada só com a linha do título (não com o bloco inteiro).
 */
export const pageBackHeaderGridSx = {
  display: 'grid',
  gridTemplateColumns: 'auto 1fr',
  gridTemplateRows: 'auto auto',
  columnGap: 1,
  alignItems: 'center',
} satisfies SxProps<Theme>;

export const pageBackIconCellSx = {
  gridRow: 1,
  gridColumn: 1,
} satisfies SxProps<Theme>;

export const pageBackTitleCellSx = {
  gridRow: 1,
  gridColumn: 2,
  minWidth: 0,
} satisfies SxProps<Theme>;

export const pageBackSubtitleCellSx = {
  gridRow: 2,
  gridColumn: 2,
  minWidth: 0,
  color: 'text.secondary',
} satisfies SxProps<Theme>;

export const pageToolbarRowSx = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  gap: 1,
} satisfies SxProps<Theme>;

export const pageToolbarActionsSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  flexShrink: 0,
} satisfies SxProps<Theme>;

export const pageSectionTitleSx = {
  mb: 1.5,
  fontWeight: 700,
} satisfies SxProps<Theme>;

export const pageBackHeaderSx = {
  flex: 1,
  minWidth: 0,
} satisfies SxProps<Theme>;

export const rawInputBoxSx = {
  px: 2,
  pl: 2.5,
  py: 1.25,
  ...listItemSurfaceSx,
} satisfies SxProps<Theme>;

/** Alinha o bloco com o título ao lado do botão voltar. */
export const rawInputOffsetSx = {
  ml: { xs: 0, sm: 6 },
} satisfies SxProps<Theme>;

export const draftItemCardSx = (
  excluded: boolean,
  accentBorderColor = 'primary.light',
) =>
  ({
    p: 1.5,
    ...listItemSurfaceSx,
    borderColor: excluded ? 'divider' : accentBorderColor,
    opacity: excluded ? 0.55 : 1,
  }) satisfies SxProps<Theme>;

export const flexGrowSpacerSx = {
  flex: 1,
} satisfies SxProps<Theme>;

export const exampleChipSx = {
  maxWidth: '100%',
} satisfies SxProps<Theme>;
