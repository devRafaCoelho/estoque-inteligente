import type { InputBaseComponentProps } from '@mui/material/InputBase';
import type { ClipboardEvent, KeyboardEvent } from 'react';

export interface NumberInputOptions {
  allowNegative?: boolean;
}

/**
 * Bloqueia teclas inválidas em <input type="number">
 * (navegadores aceitam "e"/"E" por notação científica).
 */
export function blockInvalidNumberKeyDown(
  event: KeyboardEvent<HTMLElement>,
  { allowNegative = false }: NumberInputOptions = {},
) {
  const { key } = event;
  if (key === 'e' || key === 'E' || key === '+') {
    event.preventDefault();
    return;
  }
  if (key === '-' && !allowNegative) {
    event.preventDefault();
  }
}

/** Impede colar texto com notação científica / sinal inválido. */
export function blockInvalidNumberPaste(
  event: ClipboardEvent<HTMLElement>,
  { allowNegative = false }: NumberInputOptions = {},
) {
  const text = event.clipboardData?.getData('text') ?? '';
  if (/[eE+]/.test(text) || (!allowNegative && text.includes('-'))) {
    event.preventDefault();
  }
}

/** Props para quantidade >= 0 (aceita decimais). */
export function nonNegativeDecimalInputProps(
  extra: InputBaseComponentProps = {},
): InputBaseComponentProps {
  return {
    step: 'any',
    min: 0,
    inputMode: 'decimal',
    onKeyDown: blockInvalidNumberKeyDown,
    onPaste: blockInvalidNumberPaste,
    ...extra,
  };
}

/** Props para inteiros positivos (ex.: dias). */
export function positiveIntegerInputProps(
  extra: InputBaseComponentProps = {},
): InputBaseComponentProps {
  return {
    step: 1,
    min: 1,
    inputMode: 'numeric',
    onKeyDown: blockInvalidNumberKeyDown,
    onPaste: blockInvalidNumberPaste,
    ...extra,
  };
}
