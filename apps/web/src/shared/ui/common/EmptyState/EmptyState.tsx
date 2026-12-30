import Box from '@mui/material/Box';
import type { SxProps, Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import type { ComponentType, ReactNode } from 'react';
import { EMPTY_STATE_CONFIG, type EmptyStateSize } from './emptyStateConfig';
import {
  actionSx,
  descriptionSx,
  iconSx,
  iconWrapSx,
  imageSx,
  rootSx,
  titleSx,
} from './EmptyState.styled';

export interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  /** Ícone MUI usado como visual padrão. */
  icon?: ComponentType<{ sx?: SxProps<Theme> }> | null;
  /** URL/path de imagem (tem prioridade sobre `icon`). */
  imageSrc?: string | null;
  imageAlt?: string;
  /** Visual customizado (tem prioridade sobre `imageSrc` e `icon`). */
  image?: ReactNode;
  size?: EmptyStateSize;
  /** CTA opcional abaixo da descrição. */
  action?: ReactNode;
  sx?: SxProps<Theme>;
}

type SxArray = Extract<SxProps<Theme>, readonly unknown[]>;

const isSxArray = (sx: SxProps<Theme>): sx is SxArray => Array.isArray(sx);

const toSxArray = (sx?: SxProps<Theme>): SxArray => {
  if (!sx) return [];
  return isSxArray(sx) ? sx : [sx];
};

/** Empty state reutilizável (imagem/ícone + título + descrição). */
export default function EmptyState({
  title,
  description,
  icon: Icon,
  imageSrc,
  imageAlt = '',
  image,
  size = EMPTY_STATE_CONFIG.defaultSize,
  action,
  sx,
}: EmptyStateProps) {
  const sizeTokens =
    EMPTY_STATE_CONFIG.sizes[size] || EMPTY_STATE_CONFIG.sizes.md;

  let visual: ReactNode = null;
  if (image) {
    visual = image;
  } else if (imageSrc) {
    visual = (
      <Box
        component="img"
        src={imageSrc}
        alt={imageAlt}
        sx={imageSx(sizeTokens)}
      />
    );
  } else if (Icon) {
    visual = (
      <Box sx={iconWrapSx(sizeTokens)} aria-hidden>
        <Icon sx={iconSx(sizeTokens)} />
      </Box>
    );
  }

  return (
    <Box sx={[...toSxArray(rootSx(sizeTokens)), ...toSxArray(sx)]}>
      {visual}
      <Typography variant={sizeTokens.titleVariant} sx={titleSx}>
        {title}
      </Typography>
      {description ? (
        <Typography variant={sizeTokens.descriptionVariant} sx={descriptionSx}>
          {description}
        </Typography>
      ) : null}
      {action ? <Box sx={actionSx}>{action}</Box> : null}
    </Box>
  );
}
