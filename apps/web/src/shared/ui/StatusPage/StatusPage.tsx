import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import brandLogo from '../../assets/brand-logo.png';
import { AUTH_ENTER_FORM_DELAY_MS } from '../../lib/authEnterMotion';
import { usePrefersReducedMotion } from '../../lib/useShellMode';
import { authEnterSx } from '../styles/authEnterStyles';
import { STATUS_PAGE_COPY } from './statusPageCopy';
import {
  statusPageActionsSx,
  statusPageLogoSx,
  statusPageRootSx,
  statusPageSubtitleSx,
  statusPageTitleSx,
} from './StatusPage.styled';

export interface StatusPageProps {
  title: ReactNode;
  subtitle: ReactNode;
  actions: ReactNode;
  role?: 'status' | 'alert';
}

/** Página cheia para endereço inexistente ou falha de tela. */
export default function StatusPage({
  title,
  subtitle,
  actions,
  role = 'status',
}: StatusPageProps) {
  const reduceMotion = usePrefersReducedMotion();

  return (
    <Box sx={statusPageRootSx} role={role}>
      <Box sx={authEnterSx(reduceMotion)}>
        <Box
          component="img"
          src={brandLogo}
          alt={STATUS_PAGE_COPY.logoAlt}
          sx={statusPageLogoSx}
        />
        <Typography variant="h5" fontWeight={800} sx={statusPageTitleSx}>
          {title}
        </Typography>
        <Typography color="text.secondary" sx={statusPageSubtitleSx}>
          {subtitle}
        </Typography>
      </Box>
      <Stack
        spacing={1.5}
        sx={{
          ...statusPageActionsSx,
          ...authEnterSx(reduceMotion, AUTH_ENTER_FORM_DELAY_MS),
        }}
      >
        {actions}
      </Stack>
    </Box>
  );
}
