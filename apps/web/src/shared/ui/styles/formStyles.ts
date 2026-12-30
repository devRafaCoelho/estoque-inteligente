import type { StackProps } from '@mui/material/Stack';
import type { SxProps, Theme } from '@mui/material/styles';
/**
 * Estilos compartilhados para formulários.
 */

/** Altura padrão dos OutlinedInput médios (alinha com SpeechTextField compact). */
export const FORM_OUTLINED_INPUT_MIN_HEIGHT_PX = 56;

export const formOutlinedInputMinHeightSx = {
  '& .MuiOutlinedInput-root': {
    minHeight: FORM_OUTLINED_INPUT_MIN_HEIGHT_PX,
  },
} satisfies SxProps<Theme>;

export const formStackSpacing = 2.5;

export const formGridSx = {
  display: 'grid',
  gap: { xs: 2, sm: 1.5 },
  gridTemplateColumns: {
    xs: '1fr',
    sm: 'repeat(2, minmax(0, 1fr))',
  },
  overflow: 'visible',
  '& .MuiFormControl-root': {
    overflow: 'visible',
  },
} satisfies SxProps<Theme>;

export const fullWidthFieldSx = {
  gridColumn: '1 / -1',
} satisfies SxProps<Theme>;

// Props do `Stack`: `direction` não é uma propriedade de `sx`.
export const formFieldRowSx = {
  direction: { xs: 'column', sm: 'row' },
} satisfies Pick<StackProps, 'direction'>;

export const unitSelectMinWidthSx = {
  minWidth: { sm: 120 },
} satisfies SxProps<Theme>;

export const confirmationRowSx = {
  px: 1.5,
  py: 1,
  borderRadius: 2,
  bgcolor: 'background.default',
} satisfies SxProps<Theme>;

export const confirmationHeaderSx = {
  mb: 2.5,
  textAlign: 'center',
} satisfies SxProps<Theme>;

export const confirmationIconSx = {
  fontSize: 40,
} satisfies SxProps<Theme>;
