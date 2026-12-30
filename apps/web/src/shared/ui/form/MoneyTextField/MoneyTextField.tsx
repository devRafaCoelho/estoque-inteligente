import type { ReactNode } from 'react';
import type { InputProps as MuiInputProps } from '@mui/material/Input';
import InputAdornment from '@mui/material/InputAdornment';
import type { SxProps, Theme } from '@mui/material/styles';
import TextField, {
  type StandardTextFieldProps,
  type TextFieldVariants,
} from '@mui/material/TextField';
import { moneyToDisplay, parseMoneyInput } from '../../../lib/moneyInput';
import { formOutlinedInputMinHeightSx } from '../../styles/formStyles';
import { MONEY_TEXT_FIELD_CONFIG } from './moneyTextFieldConfig';

type TextFieldSlotProps = NonNullable<StandardTextFieldProps['slotProps']>;
// Os slots mesclados aqui precisam ser objetos.
type ObjectSlot<K extends keyof TextFieldSlotProps> = Exclude<
  TextFieldSlotProps[K],
  (...args: never[]) => unknown
>;

type InputSlotProps = Partial<Omit<MuiInputProps, 'ref'>>;

export type MoneyTextFieldProps = Omit<
  StandardTextFieldProps,
  'value' | 'onChange' | 'slotProps' | 'variant'
> & {
  variant?: TextFieldVariants;
  value?: number | string | null;
  onChange?: (next: number | '') => void;
  currencyAdornment?: ReactNode;
  slotProps?: Omit<TextFieldSlotProps, 'input' | 'inputLabel' | 'htmlInput'> & {
    input?: InputSlotProps;
    inputLabel?: ObjectSlot<'inputLabel'>;
    htmlInput?: ObjectSlot<'htmlInput'>;
  };
};

type SxArray = Extract<SxProps<Theme>, readonly unknown[]>;

const isSxArray = (sx: SxProps<Theme>): sx is SxArray => Array.isArray(sx);

const toSxArray = (sx?: SxProps<Theme>): SxArray => {
  if (!sx) return [];
  return isSxArray(sx) ? sx : [sx];
};

/**
 * Campo monetário padronizado (máscara pt-BR por centavos + prefixo R$).
 * value/onChange trabalham com número em reais (ou "" quando vazio).
 */
export default function MoneyTextField({
  value,
  onChange,
  currencyAdornment = MONEY_TEXT_FIELD_CONFIG.currencyAdornment,
  size = MONEY_TEXT_FIELD_CONFIG.defaultSize,
  fullWidth = true,
  sx,
  slotProps,
  InputProps,
  inputProps,
  ...props
}: MoneyTextFieldProps) {
  const mergedInputSlot: InputSlotProps = {
    ...InputProps,
    ...slotProps?.input,
  };

  return (
    <TextField
      {...props}
      size={size}
      fullWidth={fullWidth}
      value={moneyToDisplay(value)}
      onChange={(event) => onChange?.(parseMoneyInput(event.target.value))}
      sx={[...toSxArray(formOutlinedInputMinHeightSx), ...toSxArray(sx)]}
      slotProps={{
        ...slotProps,
        inputLabel: {
          shrink: true,
          ...slotProps?.inputLabel,
        },
        htmlInput: {
          inputMode: 'numeric',
          autoComplete: 'off',
          ...inputProps,
          ...slotProps?.htmlInput,
        },
        input: {
          ...mergedInputSlot,
          startAdornment: mergedInputSlot.startAdornment ?? (
            <InputAdornment position="start">
              {currencyAdornment}
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
