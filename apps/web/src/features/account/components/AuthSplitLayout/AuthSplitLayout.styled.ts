import type { SxProps, Theme } from '@mui/material/styles';
import { APP_PAGE_GRADIENT } from '../../../../shared/ui/theme';

export const authSplitRootSx = (theme: Theme, isMobile: boolean) =>
  ({
    minHeight: '100dvh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: isMobile ? 'transparent' : APP_PAGE_GRADIENT,
    p: { xs: 0, md: 3 },
  }) satisfies SxProps<Theme>;

export const authSplitPaperSx = (theme: Theme) =>
  ({
    width: '100%',
    maxWidth: { xs: '100%', md: 960 },
    minHeight: { xs: '100dvh', md: 560 },
    display: 'flex',
    flexDirection: { xs: 'column', md: 'row' },
    overflow: 'hidden',
    borderRadius: { xs: 0, md: 4 },
    border: 'none',
    outline: 'none',
    background: {
      xs: 'transparent',
      md: `linear-gradient(90deg, ${theme.palette.primary.dark} 46%, ${theme.palette.background.paper} 46%)`,
    },
    bgcolor: 'transparent',
    boxShadow: {
      xs: 'none',
      md: '0 18px 48px rgba(6, 32, 22, 0.45)',
    },
  }) satisfies SxProps<Theme>;

export const authSplitBrandPanelSx = (theme: Theme, isMobile: boolean) =>
  ({
    flex: { md: '0 0 46%' },
    alignSelf: 'stretch',
    background: isMobile
      ? `linear-gradient(145deg, ${theme.palette.primary.dark} 0%, #0E2A1C 55%, #123626 100%)`
      : `linear-gradient(160deg, #0E2A1C 0%, ${theme.palette.primary.dark} 55%, #123626 100%)`,
    color: '#fbf8f0',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    textAlign: 'center',
    px: { xs: 3, sm: 4, md: 5 },
    py: { xs: 3.5, md: 5 },
    position: 'relative',
    overflow: 'hidden',
    border: 'none',
  }) satisfies SxProps<Theme>;

export const authSplitBrandGlowSx = {
  position: 'absolute',
  inset: 0,
  background:
    'radial-gradient(circle at 20% 20%, rgba(61,190,115,0.22), transparent 45%), radial-gradient(circle at 80% 80%, rgba(18,54,38,0.35), transparent 40%)',
  pointerEvents: 'none',
} satisfies SxProps<Theme>;

/** Logo completa (ícone + wordmark) em todos os breakpoints. */
export const authSplitBrandLogoSx = {
  position: 'relative',
  width: '100%',
  maxWidth: { xs: 280, sm: 320, md: 340 },
  height: 'auto',
  objectFit: 'contain',
  mb: { xs: 1.5, md: 2.5 },
  filter: 'drop-shadow(0 10px 28px rgba(0,0,0,0.45))',
} satisfies SxProps<Theme>;

export const authSplitBrandSubtitleSx = {
  position: 'relative',
  mt: 0.5,
  opacity: 0.9,
  maxWidth: 360,
  lineHeight: 1.45,
  fontSize: { xs: '0.95rem', md: '1rem' },
} satisfies SxProps<Theme>;

export const authSplitFeaturesStackSx = {
  position: 'relative',
  mt: 4,
  width: '100%',
  maxWidth: 360,
} satisfies SxProps<Theme>;

export const authSplitFeatureItemSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.25,
} satisfies SxProps<Theme>;

export const authSplitFeatureIconSx = {
  fontSize: 20,
  color: 'primary.light',
  opacity: 0.95,
  flexShrink: 0,
} satisfies SxProps<Theme>;

export const authSplitFeatureTextSx = {
  opacity: 0.92,
  lineHeight: 1.45,
  fontWeight: 600,
  letterSpacing: '0.01em',
} satisfies SxProps<Theme>;

export const authSplitFormPanelSx = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  px: { xs: 3, sm: 4, md: 6 },
  py: { xs: 3, md: 5 },
  mt: { xs: -2, md: 0 },
  bgcolor: 'background.paper',
  borderRadius: { xs: '24px 24px 0 0', md: 0 },
  position: 'relative',
  zIndex: 1,
  boxShadow: { xs: '0 -8px 24px rgba(0,0,0,0.28)', md: 'none' },
} satisfies SxProps<Theme>;

export type AuthHeaderSpacing = 'default' | 'spacious';

/** Unidades do tema MUI (8 px). 5 = 40 px. */
export const AUTH_FORM_HEADER_SPACING = {
  defaultTouchMb: 2,
  defaultDesktopMb: 3,
  spaciousMb: 5,
} as const;

export function authFormHeaderMb(
  spacing: AuthHeaderSpacing,
  shell: 'touch' | 'desktop',
) {
  if (spacing === 'spacious') {
    return AUTH_FORM_HEADER_SPACING.spaciousMb;
  }

  return shell === 'touch'
    ? AUTH_FORM_HEADER_SPACING.defaultTouchMb
    : AUTH_FORM_HEADER_SPACING.defaultDesktopMb;
}

export const authSplitFormHeaderSx = (
  align: 'start' | 'center' = 'start',
  spacing: AuthHeaderSpacing = 'default',
) =>
  ({
    mb: authFormHeaderMb(spacing, 'desktop'),
    textAlign: align === 'center' ? 'center' : { xs: 'center', md: 'left' },
  }) satisfies SxProps<Theme>;

export const authTouchLogoSx = {
  height: 48,
  width: 'auto',
  maxWidth: 280,
  display: 'block',
  mx: 'auto',
  mb: 2,
} satisfies SxProps<Theme>;

export const authTouchHeaderSx = {
  textAlign: 'center',
} satisfies SxProps<Theme>;

export const authSplitFormSubtitleSx = {
  mt: 0.75,
} satisfies SxProps<Theme>;
