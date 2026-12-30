import type { SxProps, Theme } from '@mui/material/styles';
import { listItemSurfaceSx } from '../../../../shared/ui/styles/surfaceStyles';

export const pageStackSpacing = 3;

export const financePageSx: SxProps<Theme> = {
  overflowX: 'hidden',
  maxWidth: '100%',
};

export const summaryCardSx: SxProps<Theme> = {
  width: '100%',
};

export const summaryCardContentSx: SxProps<Theme> = {
  py: 1.75,
  '&:last-child': { pb: 1.75 },
};

export const deltaSx = (positive: boolean): SxProps<Theme> => ({
  color: positive ? 'error.main' : 'success.main',
  fontWeight: 700,
});

export const sectionCardSx: SxProps<Theme> = {
  ...listItemSurfaceSx,
  p: 1.75,
};

export const categoryRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  py: 0.75,
};

export const categoryBarTrackSx: SxProps<Theme> = {
  height: 6,
  borderRadius: 999,
  bgcolor: 'action.hover',
  overflow: 'hidden',
  mt: 0.5,
};

export const categoryBarFillSx = (ratio: number): SxProps<Theme> => ({
  width: `${Math.min(100, Math.max(0, ratio * 100))}%`,
  height: '100%',
  bgcolor: 'primary.main',
});

/** Lista horizontal de meses (mesmo padrão visual das categorias). */
export const seriesRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  py: 0.75,
};

export const seriesBarTrackSx = categoryBarTrackSx;

export const seriesBarFillSx = categoryBarFillSx;

export const categoryMonthControlSx: SxProps<Theme> = {
  mb: 1.5,
};

export const tipItemSx: SxProps<Theme> = {
  p: 1.5,
  ...listItemSurfaceSx,
};

export const recentItemSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 1,
  py: 1,
  borderBottom: '1px solid',
  borderColor: 'divider',
  '&:last-child': { borderBottom: 'none' },
};
