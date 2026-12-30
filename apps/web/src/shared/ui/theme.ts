import { createTheme } from '@mui/material/styles';
import { CARD_BORDER_RADIUS_PX } from './styles/surfaceStyles';

export const APP_BACKGROUND_TOP = '#123626';
export const APP_BACKGROUND_BOTTOM = '#0E2A1C';
export const APP_PAGE_GRADIENT = `linear-gradient(180deg, ${APP_BACKGROUND_TOP} 0%, ${APP_BACKGROUND_BOTTOM} 100%)`;
export const APP_HEADER_SURFACE = '#081910';
export const APP_SURFACE = '#143426';
export const APP_OVERLAY_SURFACE = '#245C42';
export const APP_OVERLAY_BORDER = '1px solid rgba(251, 248, 240, 0.2)';
export const APP_OVERLAY_SHADOW = '0 14px 36px rgba(0, 0, 0, 0.5)';
export const APP_TEXT_PRIMARY = '#fbf8f0';
export const APP_TEXT_SECONDARY = '#b9d1c3';
export const DISPLAY_FONT_FAMILY = '"Comic Neue", "Comic Sans MS", cursive';
export const BODY_FONT_FAMILY = '"Nunito", "Segoe UI", sans-serif';

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#3dbe73',
      light: '#8be0ad',
      dark: '#1C5138',
      contrastText: '#062016',
    },
    secondary: {
      main: '#7eb6ea',
    },
    background: {
      default: APP_BACKGROUND_TOP,
      paper: APP_SURFACE,
    },
    text: {
      primary: APP_TEXT_PRIMARY,
      secondary: APP_TEXT_SECONDARY,
    },
    divider: 'rgba(251, 248, 240, 0.16)',
    stock: {
      ok: '#7dcea0',
      low: '#ffb74d',
      out: '#ef9a9a',
    },
  },
  typography: {
    fontFamily: BODY_FONT_FAMILY,
    h1: { fontFamily: DISPLAY_FONT_FAMILY, fontWeight: 700 },
    h2: { fontFamily: DISPLAY_FONT_FAMILY, fontWeight: 700 },
    h3: { fontFamily: DISPLAY_FONT_FAMILY, fontWeight: 700 },
    h4: { fontFamily: DISPLAY_FONT_FAMILY, fontWeight: 700 },
    h5: {
      fontFamily: DISPLAY_FONT_FAMILY,
      fontWeight: 700,
      letterSpacing: '-0.02em',
    },
    h6: { fontFamily: DISPLAY_FONT_FAMILY, fontWeight: 700 },
    button: { fontWeight: 700, textTransform: 'none', lineHeight: 1 },
  },
  shape: {
    borderRadius: 16,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': {
          '--safe-top':
            'var(--safe-area-inset-top, env(safe-area-inset-top, 0px))',
          '--safe-right':
            'var(--safe-area-inset-right, env(safe-area-inset-right, 0px))',
          '--safe-bottom':
            'var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))',
          '--safe-left':
            'var(--safe-area-inset-left, env(safe-area-inset-left, 0px))',
        },
        html: {
          backgroundColor: APP_BACKGROUND_BOTTOM,
          backgroundImage: APP_PAGE_GRADIENT,
          backgroundAttachment: 'fixed',
        },
        body: {
          backgroundColor: APP_BACKGROUND_BOTTOM,
          backgroundImage: APP_PAGE_GRADIENT,
          backgroundAttachment: 'fixed',
          color: APP_TEXT_PRIMARY,
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        variant: 'outlined',
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ ownerState }) => ({
          ...(ownerState.size !== 'small' ? { minHeight: 56 } : null),
        }),
        notchedOutline: {
          '& legend': {
            transition: 'none',
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        outlined: {
          '&.MuiInputLabel-shrink': {
            backgroundColor: 'transparent',
            paddingInline: 0,
            marginLeft: 0,
          },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          minHeight: 44,
          borderRadius: 14,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1,
          '& .MuiButton-startIcon, & .MuiButton-endIcon': {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            alignSelf: 'center',
            marginTop: 0,
            marginBottom: 0,
            transform: 'translateY(-2px)',
            '& .MuiSvgIcon-root, & > *:nth-of-type(1)': {
              display: 'block',
              margin: 0,
              verticalAlign: 'unset',
            },
          },
        },
        startIcon: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        },
        endIcon: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        },
      },
    },
    MuiFab: {
      styleOverrides: {
        root: { boxShadow: '0 4px 14px rgba(6, 32, 22, 0.45)' },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: CARD_BORDER_RADIUS_PX,
          boxShadow: '0 8px 24px rgba(6, 32, 22, 0.35)',
          border: '1px solid rgba(251, 248, 240, 0.1)',
          backgroundImage: 'none',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: {
          backgroundColor: APP_OVERLAY_SURFACE,
          backgroundImage: 'none',
          border: APP_OVERLAY_BORDER,
          boxShadow: APP_OVERLAY_SHADOW,
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: APP_OVERLAY_SURFACE,
          backgroundImage: 'none',
          border: APP_OVERLAY_BORDER,
          boxShadow: APP_OVERLAY_SHADOW,
        },
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        paper: {
          backgroundColor: APP_OVERLAY_SURFACE,
          backgroundImage: 'none',
          border: APP_OVERLAY_BORDER,
          boxShadow: APP_OVERLAY_SHADOW,
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: APP_OVERLAY_SURFACE,
          border: APP_OVERLAY_BORDER,
          boxShadow: APP_OVERLAY_SHADOW,
          color: APP_TEXT_PRIMARY,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        },
        label: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1,
          paddingTop: 0,
          paddingBottom: 0,
        },
      },
    },
  },
});

export default theme;
