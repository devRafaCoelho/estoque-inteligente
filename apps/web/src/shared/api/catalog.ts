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
  ProductSchema,
  type Product,
  type ProductCategory,
  type ProductDetailResponse,
  type ProductListResponse,
  type ProductCreateRequestSchema,
  type ProductUpdateRequest,
  type StockUnit,
} from '@estoque/contracts';
import { api, isTransientError, seg, type Body } from '../api-client';
import { createCachedLoader } from '../lib/cached-loader';
import { readCache } from '../offline/read-cache';

const PRODUCTS = '/api/products';
const CACHED_PRODUCTS = 'products';

const categories = createCachedLoader(async () => {
  const data = await readCache.through(
    'categories',
    CategoryListResponseSchema,
    () => api.get('/api/product-categories', CategoryListResponseSchema),
  );
  return data.categories;
});
const units = createCachedLoader(
  async () =>
    (
      await readCache.through('units', StockUnitListResponseSchema, () =>
        api.get('/api/stock-units', StockUnitListResponseSchema),
      )
    ).units,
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

/** Aplica à cópia local os mesmos filtros da API. */
export function filterProducts(
  products: readonly Product[],
  { search, category, status, active }: ProductFilters,
): Product[] {
  const term = search?.trim().toLowerCase();
  const wantActive = String(active ?? true) !== 'false';
  return products.filter(
    (p) =>
      p.active === wantActive &&
      (!category || p.category === category) &&
      (!status || p.stockStatus === status) &&
      (!term || p.name.toLowerCase().includes(term)),
  );
}

const cachedProducts = () =>
  readCache.read(CACHED_PRODUCTS, ProductListResponseSchema);

/** Atualiza a cópia local com saldos recebidos em outras respostas. */
export function rememberProducts(changed: readonly Product[]) {
  if (!changed.length) return;
  const byId = new Map(changed.map((p) => [p.id, ProductSchema.parse(p)]));
  readCache.update(CACHED_PRODUCTS, ProductListResponseSchema, (cached) => {
    const known = new Set(cached.products.map((p) => p.id));
    const products = [
      ...cached.products.map((p) => byId.get(p.id) ?? p),
      ...[...byId.values()].filter((p) => !known.has(p.id)),
    ].filter((p) => p.active);
    return {
      products: products.sort((a, b) => a.name.localeCompare(b.name)),
    };
  });
}

export async function listProducts(
  filters: ProductFilters = {},
): Promise<ProductListResponse> {
  const { search, category, status, active } = filters;
  const fetcher = () =>
    api.get(PRODUCTS, ProductListResponseSchema, {
      query: { search, category, status, active },
    });
  const complete = !search && !category && !status;
  if (complete && String(active ?? true) !== 'false') {
    return readCache.through(
      CACHED_PRODUCTS,
      ProductListResponseSchema,
      fetcher,
    );
  }
  try {
    const data = await fetcher();
    rememberProducts(data.products);
    return data;
  } catch (error) {
    const cached = isTransientError(error) ? cachedProducts() : null;
    if (!cached) throw error;
    return { products: filterProducts(cached.products, filters) };
  }
}

export async function getProductById(
  id: string,
): Promise<ProductDetailResponse> {
  try {
    const data = await api.get(
      `${PRODUCTS}/${seg(id)}`,
      ProductDetailResponseSchema,
    );
    rememberProducts([data.product]);
    return data;
  } catch (error) {
    const cached = isTransientError(error)
      ? cachedProducts()?.products.find((p) => p.id === id)
      : undefined;
    if (!cached) throw error;
    // Sem conexão, o detalhe traz só o que a lista conhece.
    return {
      product: {
        ...cached,
        notes: null,
        consumptionCycleDays: null,
        createdAt: '',
        updatedAt: '',
        movements: [],
      },
    };
  }
}
export async function createProductsBatch(products: ProductCreateBody[]) {
  const data = await api.post(`${PRODUCTS}/batch`, ProductBatchResponseSchema, {
    products,
  });
  rememberProducts(data.created);
  return data;
}
export async function updateProduct(id: string, body: ProductUpdateBody) {
  const data = await api.patch(
    `${PRODUCTS}/${seg(id)}`,
    ProductDetailResponseSchema,
    body,
  );
  rememberProducts([data.product]);
  return data;
}
/** Exclusão lógica: preserva o histórico. */
export async function deleteProduct(id: string) {
  const data = await api.delete(
    `${PRODUCTS}/${seg(id)}`,
    ProductDeleteResponseSchema,
  );
  readCache.update(CACHED_PRODUCTS, ProductListResponseSchema, (cached) => ({
    products: cached.products.filter((p) => p.id !== id),
  }));
  return data;
}
