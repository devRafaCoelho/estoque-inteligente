export interface FormatMoneyOptions {
  locale?: string;
  currency?: string;
}

/** Formata valor monetário (pt-BR / BRL por padrão). */
export function formatMoney(
  value: number | string | null | undefined,
  { locale = 'pt-BR', currency = 'BRL' }: FormatMoneyOptions = {},
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(Number(value) || 0);
}
