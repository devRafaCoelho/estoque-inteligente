import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { useTheme } from '@mui/material/styles';
import brandLogo from '../../../../shared/assets/brand-logo.png';
import {
  usePrefersReducedMotion,
  useShellMode,
} from '../../../../shared/lib/useShellMode';
import { AUTH_ENTER_FORM_DELAY_MS } from '../../../../shared/lib/authEnterMotion';
import { authEnterSx } from '../../../../shared/ui/styles/authEnterStyles';
import { AUTH_SPLIT_LAYOUT_COPY } from './authSplitLayoutCopy';
import {
  authFormHeaderMb,
  authSplitBrandGlowSx,
  authSplitBrandLogoSx,
  authSplitBrandPanelSx,
  authSplitBrandSubtitleSx,
  authSplitFeatureIconSx,
  authSplitFeatureItemSx,
  authSplitFeatureTextSx,
  authSplitFeaturesStackSx,
  authSplitFormHeaderSx,
  authSplitFormPanelSx,
  authSplitFormSubtitleSx,
  authSplitPaperSx,
  authSplitRootSx,
  authTouchHeaderSx,
  authTouchLogoSx,
  type AuthHeaderSpacing,
} from './AuthSplitLayout.styled';

export interface AuthSplitLayoutProps {
  formTitle: ReactNode;
  formSubtitle?: ReactNode;
  brandSubtitle?: string;
  headerAlign?: 'start' | 'center';
  headerSpacing?: AuthHeaderSpacing;
  children?: ReactNode;
}

/**
 * No toque, o login ocupa a tela como um app. No desktop, marca à esquerda
 * e formulário à direita.
 */
export default function AuthSplitLayout({
  formTitle,
  formSubtitle,
  brandSubtitle = AUTH_SPLIT_LAYOUT_COPY.defaultBrandSubtitle,
  headerAlign = 'start',
  headerSpacing = 'default',
  children,
}: AuthSplitLayoutProps) {
  const theme = useTheme();
  const touch = useShellMode() === 'touch';
  const reduceMotion = usePrefersReducedMotion();
  const touchHeaderMb = authFormHeaderMb(headerSpacing, 'touch');

  if (touch) {
    return (
      <Box
        sx={{
          minHeight: '100dvh',
          background: 'transparent',
          px: 2.5,
          pt: 'calc(1.5rem + var(--safe-top))',
          pb: 'calc(1.5rem + var(--safe-bottom))',
        }}
      >
        <Box sx={{ ...authTouchHeaderSx, ...authEnterSx(reduceMotion) }}>
          <Box
            component="img"
            src={brandLogo}
            alt={AUTH_SPLIT_LAYOUT_COPY.logoAlt}
            sx={authTouchLogoSx}
          />
          <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5 }}>
            {formTitle}
          </Typography>
          {formSubtitle ? (
            <Typography color="text.secondary" sx={{ mb: touchHeaderMb }}>
              {formSubtitle}
            </Typography>
          ) : (
            <Box sx={{ mb: touchHeaderMb }} />
          )}
        </Box>
        <Box sx={authEnterSx(reduceMotion, AUTH_ENTER_FORM_DELAY_MS)}>
          {children}
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={authSplitRootSx(theme, false)}>
      <Paper elevation={0} sx={authSplitPaperSx(theme)}>
        <Box
          sx={{
            ...authSplitBrandPanelSx(theme, false),
            ...authEnterSx(reduceMotion),
          }}
        >
          <Box sx={authSplitBrandGlowSx} />
          <Box
            component="img"
            src={brandLogo}
            alt={AUTH_SPLIT_LAYOUT_COPY.logoAlt}
            sx={authSplitBrandLogoSx}
          />
          {brandSubtitle && (
            <Typography variant="body1" sx={authSplitBrandSubtitleSx}>
              {brandSubtitle}
            </Typography>
          )}
          <Stack spacing={1.75} sx={authSplitFeaturesStackSx}>
            {AUTH_SPLIT_LAYOUT_COPY.featureBullets.map((item) => (
              <Box key={item} sx={authSplitFeatureItemSx}>
                <CheckCircleOutlineIcon sx={authSplitFeatureIconSx} />
                <Typography variant="body2" sx={authSplitFeatureTextSx}>
                  {item}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>
        <Box sx={authSplitFormPanelSx}>
          <Box
            sx={{
              ...authSplitFormHeaderSx(headerAlign, headerSpacing),
              ...authEnterSx(reduceMotion),
            }}
          >
            <Typography variant="h5" fontWeight={800}>
              {formTitle}
            </Typography>
            {formSubtitle ? (
              <Typography color="text.secondary" sx={authSplitFormSubtitleSx}>
                {formSubtitle}
              </Typography>
            ) : null}
          </Box>
          <Box sx={authEnterSx(reduceMotion, AUTH_ENTER_FORM_DELAY_MS)}>
            {children}
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}
