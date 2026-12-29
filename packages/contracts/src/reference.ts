import { z } from 'zod';

export const ProductCategorySchema = z.enum([
  'cleaning',
  'hygiene',
  'produce',
  'grocery',
  'dairy',
  'beverages',
  'frozen',
  'household',
  'other',
]);
export type ProductCategory = z.infer<typeof ProductCategorySchema>;

export const StockUnitSchema = z.enum([
  'un',
  'g',
  'kg',
  'ml',
  'l',
  'pack',
  'can',
  'bottle',
  'box',
  'other',
]);
export type StockUnit = z.infer<typeof StockUnitSchema>;

export const ReferenceOptionSchema = z.object({
  code: z.string(),
  label: z.string(),
});
export type ReferenceOption = z.infer<typeof ReferenceOptionSchema>;

export const BrazilianStateSchema = z.object({
  code: z.string(),
  name: z.string(),
});
export type BrazilianState = z.infer<typeof BrazilianStateSchema>;

export const CategoryListResponseSchema = z.object({
  categories: z.array(ReferenceOptionSchema),
});
export type CategoryListResponse = z.infer<typeof CategoryListResponseSchema>;

export const StockUnitListResponseSchema = z.object({
  units: z.array(ReferenceOptionSchema),
});
export type StockUnitListResponse = z.infer<typeof StockUnitListResponseSchema>;

export const BrazilianStateListResponseSchema = z.object({
  states: z.array(BrazilianStateSchema),
});
export type BrazilianStateListResponse = z.infer<
  typeof BrazilianStateListResponseSchema
>;
