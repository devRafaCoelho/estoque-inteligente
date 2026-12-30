import { zodResolver } from '@hookform/resolvers/zod';
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type UseFormProps,
} from 'react-hook-form';
import { z } from 'zod';

z.config(z.locales.ptBR());

/**
 * Campo de texto validado pela regra do contrato, com mensagem própria da
 * tela. O valor segue como texto para o formulário.
 */
export const textField = (rule: z.ZodType, message: string) =>
  z.string().refine((value) => rule.safeParse(value.trim()).success, message);

/** Campo numérico digitado; vazio é recusado. */
export const numberField = (rule: z.ZodType, message: string) =>
  z
    .union([z.string(), z.number()])
    .refine(
      (value) =>
        String(value).trim() !== '' && rule.safeParse(Number(value)).success,
      message,
    );

/** Campo numérico opcional; vazio ou nulo é aceito. */
export const optionalNumberField = (rule: z.ZodType, message: string) =>
  z
    .union([z.string(), z.number(), z.null()])
    .refine(
      (value) =>
        value === null ||
        String(value).trim() === '' ||
        rule.safeParse(Number(value)).success,
      message,
    );

export function toOptionalNumber(
  value: string | number | null | undefined,
): number | null {
  if (value == null || String(value).trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** `useForm` com `zodResolver`. O schema mantém os mesmos tipos na saída. */
export function useZodForm<T extends FieldValues>(
  schema: z.ZodType<T, T>,
  defaultValues: DefaultValues<T>,
  options: Omit<UseFormProps<T, unknown, T>, 'resolver' | 'defaultValues'> = {},
) {
  return useForm<T, unknown, T>({
    ...options,
    defaultValues,
    resolver: zodResolver(schema),
  });
}
