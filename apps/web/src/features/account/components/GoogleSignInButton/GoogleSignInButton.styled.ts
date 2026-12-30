import type { SxProps, Theme } from '@mui/material/styles';
import { SOCIAL_AUTH_ICON_SIZE_PX } from '../../../../shared/lib/socialAuthPresentation';

export const googleSignInWrapperSx = (disabled: boolean, iconOnly = false) =>
  ({
    position: 'relative',
    width: iconOnly ? SOCIAL_AUTH_ICON_SIZE_PX : '100%',
    minHeight: iconOnly ? SOCIAL_AUTH_ICON_SIZE_PX : 44,
    opacity: disabled ? 0.6 : 1,
  }) satisfies SxProps<Theme>;

/** Visual alinhado ao padrão Toolpad Sign-in (outlined full-width). */
export const googleSignInButtonSx = {
  width: '100%',
  color: 'text.primary',
  borderColor: 'divider',
  bgcolor: 'background.paper',
  justifyContent: 'center',
  gap: 1,
  fontWeight: 700,
  cursor: 'pointer',
  '&:hover': {
    borderColor: 'text.primary',
    bgcolor: 'action.hover',
  },
  '&.Mui-disabled': {
    cursor: 'not-allowed',
  },
} satisfies SxProps<Theme>;

export const googleSignInIconOnlySx = {
  width: SOCIAL_AUTH_ICON_SIZE_PX,
  minWidth: SOCIAL_AUTH_ICON_SIZE_PX,
  height: SOCIAL_AUTH_ICON_SIZE_PX,
  minHeight: SOCIAL_AUTH_ICON_SIZE_PX,
  p: 0,
  borderRadius: '50%',
} satisfies SxProps<Theme>;

/**
 * Host do widget oficial do Google: cobre o botão MUI (invisível, mas clicável).
 * GIS exige elemento real/visível o suficiente; clip + pointer-events:none impede o fluxo.
 */
export const googleSignInHiddenHostSx = {
  position: 'absolute',
  inset: 0,
  zIndex: 2,
  opacity: 0.01,
  overflow: 'hidden',
  cursor: 'pointer',
  '& > div': {
    width: '100% !important',
    height: '100% !important',
  },
  '& iframe': {
    width: '100% !important',
    minWidth: '100% !important',
    height: '100% !important',
  },
} satisfies SxProps<Theme>;

export const googleGlyphSx = {
  width: 20,
  height: 20,
  display: 'block',
} satisfies SxProps<Theme>;
