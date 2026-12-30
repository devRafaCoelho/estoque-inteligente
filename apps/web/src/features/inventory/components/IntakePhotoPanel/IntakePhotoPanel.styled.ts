import type { SxProps, Theme } from '@mui/material/styles';
import {
  cardBorderRadius,
  listItemSurfaceSx,
} from '../../../../shared/ui/styles/surfaceStyles';

export const photoDropSx = {
  ...listItemSurfaceSx,
  borderStyle: 'dashed',
  px: 2,
  py: 3,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 2,
} satisfies SxProps<Theme>;

export const photoActionsSx = {
  width: '100%',
  justifyContent: 'center',
  alignItems: 'stretch',
  '& > *': {
    width: { xs: '100%', lg: 'auto' },
    flex: { lg: '1 1 auto' },
  },
} satisfies SxProps<Theme>;

export const photoPreviewWrapSx = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: cardBorderRadius,
  overflow: 'hidden',
  border: '1px solid',
  borderColor: 'divider',
  bgcolor: 'action.hover',
  px: 1.5,
  py: 2,
  minHeight: 220,
  maxHeight: 420,
} satisfies SxProps<Theme>;

export const photoPreviewImgSx = {
  display: 'block',
  width: 'auto',
  maxWidth: '100%',
  maxHeight: 360,
  objectFit: 'contain',
  borderRadius: 1,
  bgcolor: 'background.paper',
  boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
} satisfies SxProps<Theme>;

export const photoClearButtonSx = {
  position: 'absolute',
  top: 10,
  right: 10,
  bgcolor: 'background.paper',
  boxShadow: 1,
  '&:hover': {
    bgcolor: 'background.paper',
  },
} satisfies SxProps<Theme>;

export const photoOverlaySx = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 1.25,
  bgcolor: 'rgba(0,0,0,0.55)',
  color: 'common.white',
  px: 2,
} satisfies SxProps<Theme>;

export const photoSubmitRowSx = {
  width: '100%',
  alignItems: 'stretch',
} satisfies SxProps<Theme>;

export const photoChangeButtonSx = {
  whiteSpace: 'nowrap',
  flexShrink: 0,
  px: 2,
} satisfies SxProps<Theme>;

export const photoSubmitButtonSx = {
  flex: 1,
  minWidth: 0,
} satisfies SxProps<Theme>;

export const photoErrorActionsSx = {
  mt: 1.25,
  width: '100%',
  alignItems: 'stretch',
  '& > *': {
    width: { xs: '100%', lg: 'auto' },
  },
} satisfies SxProps<Theme>;

/** Garante que a área de ações do Alert ocupe 100% no mobile/tablet. */
export const photoErrorAlertSx = {
  '& .MuiAlert-message': {
    width: '100%',
    minWidth: 0,
  },
} satisfies SxProps<Theme>;
