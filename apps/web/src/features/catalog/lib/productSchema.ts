import {
  IntakeItemInputSchema,
  ProductCategorySchema,
  ProductCreateRequestSchema,
  StockUnitSchema,
} from '@estoque/contracts';
import { z } from 'zod';
import {
  numberField,
  optionalNumberField,
  textField,
  toOptionalNumber,
} from '../../../shared/lib/form';

const rules = ProductCreateRequestSchema.shape;
// Mesmo intervalo do saldo, sem depender do campo `quantity` do cadastro.
const balanceRule = rules.minQuantity;
const draftQuantityRule = IntakeItemInputSchema.shape.quantity;

type NumberInput = string | number | null;

const passes = (rule: z.ZodType, value: NumberInput) =>
  rule.safeParse(Number(value)).success;

/** Só avalia a regra quando há um número; o vazio tem mensagem própria. */
const passesIfFilled = (rule: z.ZodType, value: NumberInput) =>
  toOptionalNumber(value) === null || passes(rule, value);

const requiredNumber = (
  rule: z.ZodType,
  requiredMessage: string,
  invalidMessage: string,
) =>
  numberField(z.number(), requiredMessage).refine(
    (value) => passesIfFilled(rule, value),
    invalidMessage,
  );

// Zero é aceito; acima disso, o valor precisa caber num rascunho.
const productQuantityRule = z.union([z.literal(0), draftQuantityRule]);

export const productSchema = z.object({
  name: textField(z.string().min(1), 'Informe o nome').refine(
    (value) => !value.trim() || rules.name.safeParse(value.trim()).success,
    'Nome muito longo',
  ),
  category: textField(ProductCategorySchema, 'Informe a categoria'),
  quantity: requiredNumber(
    productQuantityRule,
    'Informe a quantidade',
    'Quantidade inválida',
  ),
  unit: textField(StockUnitSchema, 'Informe a unidade'),
  minQuantity: requiredNumber(
    balanceRule,
    'Informe a quantidade mínima',
    'Quantidade mínima inválida',
  ),
  avgUnitPrice: optionalNumberField(rules.avgUnitPrice, 'Preço inválido'),
  repurchaseDays: optionalNumberField(
    z.number().refine(Number.isInteger),
    'Use um número inteiro',
  )
    .refine(
      (value) => passesIfFilled(z.number().min(1), value),
      'Informe ao menos 1 dia',
    )
    .refine(
      (value) => Number(value) < 1 || passes(rules.repurchaseDays, value),
      'Número de dias muito alto',
    ),
  notes: textField(rules.notes, 'Observações inválidas'),
});

export const consumeSchema = z.object({
  quantity: requiredNumber(
    draftQuantityRule,
    'Informe a quantidade',
    'Informe uma quantidade maior que zero',
  ),
});

export const restockSchema = z.object({
  quantity: requiredNumber(
    draftQuantityRule,
    'Informe a quantidade',
    'Informe uma quantidade maior que zero',
  ),
  unitPrice: optionalNumberField(rules.avgUnitPrice, 'Preço inválido'),
});

export type ProductFormValues = z.infer<typeof productSchema>;
export type ConsumeFormValues = z.infer<typeof consumeSchema>;
export type RestockFormValues = z.infer<typeof restockSchema>;
