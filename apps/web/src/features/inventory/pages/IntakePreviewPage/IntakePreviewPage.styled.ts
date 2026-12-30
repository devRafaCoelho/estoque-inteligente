import type { StackProps } from '@mui/material/Stack';
import type { SxProps, Theme } from '@mui/material/styles';
/** Estilos específicos da IntakePreviewPage. */

export const intakePreviewStackSpacing = 2.5;

export const lockedStackSpacing = 2;

export const actionsRowProps: StackProps = {
  direction: { xs: 'column', sm: 'row' },
  spacing: 1.25,
};

/** Bloco Confirmar / Salvar / Cancelar — mesmo gap entre todos. */
export const actionsBlockSpacing = 1.25;

// Evita quebra de HMR se algum módulo antigo ainda pedir estes nomes.
export const itemAccordionDetailsSx = {} satisfies SxProps<Theme>;
export const itemAccordionSummarySx = {} satisfies SxProps<Theme>;
export const itemAccordionSx = {} satisfies SxProps<Theme>;
export const itemInnerStackSpacing = 1.5;
export const itemListSpacing = 2;
export const itemSummaryTextSx = {} satisfies SxProps<Theme>;
export const itemSummaryMetaSx = {} satisfies SxProps<Theme>;
export const qtyUnitRowProps: StackProps = {
  direction: 'row',
  spacing: 1.5,
};
