export function isFilled(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === 'number') return !Number.isNaN(value);
  return Boolean(String(value).trim());
}

/** Número informado (aceita 0). String vazia / null não contam. */
export function isNumberFilled(value: unknown): boolean {
  if (value === '' || value == null) return false;
  const n = Number(value);
  return Number.isFinite(n);
}

export function isPositiveNumber(value: unknown): boolean {
  if (!isNumberFilled(value)) return false;
  return Number(value) > 0;
}

export function isNonNegativeNumber(value: unknown): boolean {
  if (!isNumberFilled(value)) return false;
  return Number(value) >= 0;
}

/**
 * Converte input de número opcional (RHF `setValueAs`).
 * String vazia / null → `emptyValue` (default `undefined` para required; use `null` para opcional).
 */
export function parseOptionalNumber(
  value: unknown,
  emptyValue?: undefined,
): number | undefined;
export function parseOptionalNumber(
  value: unknown,
  emptyValue: null,
): number | null;
export function parseOptionalNumber(
  value: unknown,
  emptyValue: null | undefined,
): number | null | undefined;
export function parseOptionalNumber(
  value: unknown,
  emptyValue: null | undefined = undefined,
): number | null | undefined {
  if (value === '' || value == null) return emptyValue;
  return Number(value);
}
