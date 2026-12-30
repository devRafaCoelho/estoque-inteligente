import type { SxProps, Theme } from '@mui/material/styles';
import type { EmptyStateSizeTokens } from './emptyStateConfig';

export const rootSx = (sizeTokens: EmptyStateSizeTokens) =>
  ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    py: sizeTokens.py,
    px: sizeTokens.px,
    width: '100%',
  }) satisfies SxProps<Theme>;

export const iconWrapSx = (sizeTokens: EmptyStateSizeTokens) =>
  ({
    width: sizeTokens.iconWrap,
    height: sizeTokens.iconWrap,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    mb: 2,
    bgcolor: 'rgba(31, 122, 77, 0.1)',
    color: 'primary.main',
    flexShrink: 0,
  }) satisfies SxProps<Theme>;

export const iconSx = (sizeTokens: EmptyStateSizeTokens) =>
  ({
    fontSize: sizeTokens.iconFont,
  }) satisfies SxProps<Theme>;

export const imageSx = (sizeTokens: EmptyStateSizeTokens) =>
  ({
    maxWidth: '100%',
    maxHeight: sizeTokens.imageMaxHeight,
    objectFit: 'contain',
    mb: 2,
    display: 'block',
  }) satisfies SxProps<Theme>;

export const titleSx = {
  fontWeight: 700,
  color: 'text.primary',
  mb: 0.75,
} satisfies SxProps<Theme>;

export const descriptionSx = {
  color: 'text.secondary',
  maxWidth: 420,
  mx: 'auto',
} satisfies SxProps<Theme>;

export const actionSx = {
  mt: 2.5,
} satisfies SxProps<Theme>;
