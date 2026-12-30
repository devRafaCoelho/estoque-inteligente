import {
  BrazilianStateListResponseSchema,
  CategoryListResponseSchema,
  ProductBatchResponseSchema,
  ProductCategorySchema,
  ProductDeleteResponseSchema,
  ProductDetailResponseSchema,
  ProductListResponseSchema,
  StockUnitListResponseSchema,
  StockUnitSchema,
  type ProductCategory,
  type ProductCreateRequestSchema,
  type ProductUpdateRequest,
  type StockUnit,
} from '@estoque/contracts';
import { api, seg, type Body } from '../api-client';
import { createCachedLoader } from '../lib/cached-loader';

const PRODUCTS = '/api/products';

const categories = createCachedLoader(async () => {
  const data = await api.get(
    '/api/product-categories',
    CategoryListResponseSchema,
  );
  return data.categories;
});
const units = createCachedLoader(
  async () =>
    (await api.get('/api/stock-units', StockUnitListResponseSchema)).units,
);
const states = createCachedLoader(
  async () =>
    (await api.get('/api/brazilian-states', BrazilianStateListResponseSchema))
      .states,
);

export const listProductCategories = (force = false) =>
  categories.load(force === true);
export const listStockUnits = (force = false) => units.load(force === true);
export const listBrazilianStates = (force = false) =>
  states.load(force === true);

/** As respostas aceitam códigos antigos; as requisições exigem um conhecido. */
export const toStockUnit = (value: string | null | undefined): StockUnit =>
  StockUnitSchema.safeParse(value).data ?? 'un';
export const toProductCategory = (
  value: string | null | undefined,
): ProductCategory => ProductCategorySchema.safeParse(value).data ?? 'other';

export type ProductCreateBody = Omit<
  Body<typeof ProductCreateRequestSchema>,
  'quantity'
>;
export type ProductUpdateBody = Omit<ProductUpdateRequest, 'quantity'>;

export interface ProductFilters {
  search?: string;
  category?: string;
  status?: string;
  active?: boolean | string;
}

export const listProducts = ({
  search,
  category,
  status,
  active,
}: ProductFilters = {}) =>
  api.get(PRODUCTS, ProductListResponseSchema, {
    query: { search, category, status, active },
  });
export const getProductById = (id: string) =>
  api.get(`${PRODUCTS}/${seg(id)}`, ProductDetailResponseSchema);
export const createProductsBatch = (products: ProductCreateBody[]) =>
  api.post(`${PRODUCTS}/batch`, ProductBatchResponseSchema, { products });
export const updateProduct = (id: string, body: ProductUpdateBody) =>
  api.patch(`${PRODUCTS}/${seg(id)}`, ProductDetailResponseSchema, body);
/** Exclusão lógica: preserva o histórico. */
export const deleteProduct = (id: string) =>
  api.delete(`${PRODUCTS}/${seg(id)}`, ProductDeleteResponseSchema);
