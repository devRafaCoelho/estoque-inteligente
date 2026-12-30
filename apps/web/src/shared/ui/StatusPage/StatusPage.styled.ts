import type { SxProps, Theme } from '@mui/material/styles';

export const statusPageRootSx = {
  minHeight: '100dvh',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  px: 2.5,
  pt: 'calc(1.5rem + var(--safe-top))',
  pb: 'calc(1.5rem + var(--safe-bottom))',
  background: 'transparent',
} satisfies SxProps<Theme>;

export const statusPageLogoSx = {
  height: 48,
  width: 'auto',
  maxWidth: 280,
  display: 'block',
  mx: 'auto',
  mb: 2,
} satisfies SxProps<Theme>;

export const statusPageTitleSx = {
  mb: 0.5,
} satisfies SxProps<Theme>;

export const statusPageSubtitleSx = {
  mb: 3,
  maxWidth: 360,
} satisfies SxProps<Theme>;

export const statusPageActionsSx = {
  width: '100%',
  maxWidth: 320,
} satisfies SxProps<Theme>;
