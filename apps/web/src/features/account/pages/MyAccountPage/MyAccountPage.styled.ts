import type { SxProps, Theme } from '@mui/material/styles';
/** Estilos da página Minha Conta (`MyAccountPage`). */

export const pageStackSpacing = 2;

export const layoutGridSx = {
  display: 'grid',
  gap: 3,
  gridTemplateColumns: {
    xs: '1fr',
    lg: 'minmax(280px, 380px) minmax(0, 1fr)',
  },
  alignItems: 'start',
} satisfies SxProps<Theme>;

export const columnSx = {
  width: '100%',
  minWidth: 0,
} satisfies SxProps<Theme>;

export const rightColumnStackSpacing = 3;

export const resumoCardSx = {
  textAlign: 'center',
  height: '100%',
} satisfies SxProps<Theme>;

export const cardContentSx = {
  p: 3,
} satisfies SxProps<Theme>;

export const avatarSx = {
  width: 96,
  height: 96,
  bgcolor: 'primary.main',
  fontSize: '2rem',
  fontWeight: 700,
  mx: 'auto',
  mb: 2,
} satisfies SxProps<Theme>;

export const dividerSx = {
  my: 3,
} satisfies SxProps<Theme>;

export const infoBlockSx = {
  textAlign: 'left',
  mb: 2,
} satisfies SxProps<Theme>;

export const infoListSpacing = 1.25;

export const infoLabelRowSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  mb: 0.25,
} satisfies SxProps<Theme>;

export const infoLabelSx = {
  color: 'text.secondary',
} satisfies SxProps<Theme>;

export const infoIconSx = {
  fontSize: 16,
  color: 'text.secondary',
} satisfies SxProps<Theme>;

export const infoValueSx = {
  pl: '22px',
} satisfies SxProps<Theme>;

export const firstActionButtonSx = {
  mt: 2,
} satisfies SxProps<Theme>;

export const actionButtonSx = {
  mt: 1.5,
} satisfies SxProps<Theme>;

export const providersRowSx = {
  direction: 'row',
  spacing: 1,
  flexWrap: 'wrap',
  useFlexGap: true,
  justifyContent: 'center',
  mt: 1.5,
} as const;

export const sectionCardContentSx = {
  p: 3,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
} satisfies SxProps<Theme>;

export const deleteAccountCardSx = {
  border: '1px solid',
  borderColor: 'error.main',
} satisfies SxProps<Theme>;

export const deleteAccountButtonSx = {
  alignSelf: { xs: 'stretch', sm: 'flex-start' },
} satisfies SxProps<Theme>;
