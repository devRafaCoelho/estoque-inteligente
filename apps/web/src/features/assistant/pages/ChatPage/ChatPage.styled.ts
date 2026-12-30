import type { SxProps, Theme } from '@mui/material/styles';
import {
  cardBorderRadius,
  listItemSurfaceSx,
} from '../../../../shared/ui/styles/surfaceStyles';

export const pageStackSpacing = 2;

export const messagesBoxSx: SxProps<Theme> = {
  ...listItemSurfaceSx,
  display: 'flex',
  flexDirection: 'column',
  gap: 1.25,
  p: 1.5,
  minHeight: 280,
  maxHeight: { xs: '52vh', md: '58vh' },
  overflowY: 'auto',
};

export const bubbleRowSx = (isUser: boolean): SxProps<Theme> => ({
  display: 'flex',
  justifyContent: isUser ? 'flex-end' : 'flex-start',
});

export const bubbleSx = (isUser: boolean): SxProps<Theme> => ({
  maxWidth: '100%',
  px: 1.5,
  py: 1.1,
  borderRadius: cardBorderRadius,
  bgcolor: isUser ? 'primary.main' : 'action.hover',
  color: isUser ? 'primary.contrastText' : 'text.primary',
});

export const messageColumnSx = (
  isUser: boolean,
  wide = false,
): SxProps<Theme> => ({
  maxWidth: wide ? '92%' : '85%',
  width: 'fit-content',
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: isUser ? 'flex-end' : 'flex-start',
});

export const composerBoxSx: SxProps<Theme> = {
  position: 'sticky',
  bottom: 'calc(5.75rem + var(--safe-bottom))',
  bgcolor: 'rgba(14, 42, 28, 0.92)',
  pt: 1,
  pb: 0.5,
  zIndex: 2,
};

export const bubbleMetaSx = (isUser: boolean): SxProps<Theme> => ({
  display: 'block',
  mb: 0.35,
  opacity: isUser ? 0.85 : 1,
  color: isUser ? 'inherit' : 'text.secondary',
});
