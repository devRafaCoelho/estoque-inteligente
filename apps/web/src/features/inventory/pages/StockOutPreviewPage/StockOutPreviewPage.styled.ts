import type { StackProps } from '@mui/material/Stack';
import type { SxProps, Theme } from '@mui/material/styles';
/** Estilos específicos da StockOutPreviewPage. */

export const stockOutPreviewStackSpacing = 2.5;

export const lockedStackSpacing = 2;

/** Bloco Confirmar / Cancelar — mesmo gap entre os botões. */
export const actionsBlockSpacing = 1.25;

export const allowZeroLabelSx = {
  display: 'inline-flex',
  alignItems: 'center',
  m: 0,
  gap: 1,
  '& .MuiCheckbox-root': {
    p: 0,
    m: 0,
  },
  '& .MuiFormControlLabel-label': {
    fontSize: '0.8125rem',
    lineHeight: 1.25,
    m: 0,
    pt: '1px',
  },
} satisfies SxProps<Theme>;

// Evita quebra de HMR se algum módulo antigo ainda pedir estes nomes.
export const itemAccordionDetailsSx = {} satisfies SxProps<Theme>;
export const itemAccordionSummarySx = {} satisfies SxProps<Theme>;
export const itemAccordionSx = {} satisfies SxProps<Theme>;
export const itemInnerStackSpacing = 1.5;
export const itemListSpacing = 2;
export const itemSummaryChipsSx: StackProps = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 0.75,
  useFlexGap: true,
};
export const itemSummaryMainSx = {} satisfies SxProps<Theme>;
export const itemSummaryTextSx = {} satisfies SxProps<Theme>;
export const itemSummaryMetaSx = {} satisfies SxProps<Theme>;
export const qtyUnitRowProps: StackProps = {
  direction: 'row',
  spacing: 1.5,
};
