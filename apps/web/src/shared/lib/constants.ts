import type {
  ProductCategory,
  StockStatus,
  StockUnit,
} from '@estoque/contracts';

export const TOKEN_KEY = 'estoque_token';
export const USER_KEY = 'estoque_user';

// O índice `string` permite consultar códigos antigos vindos da API.
export const CATEGORY_LABELS: Record<ProductCategory, string> &
  Record<string, string> = {
  cleaning: 'Limpeza',
  hygiene: 'Higiene',
  produce: 'Hortifruti',
  grocery: 'Mercearia',
  dairy: 'Laticínios',
  beverages: 'Bebidas',
  frozen: 'Congelados',
  household: 'Casa',
  other: 'Outros',
};

export const UNIT_LABELS: Record<StockUnit, string> & Record<string, string> = {
  un: 'un',
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'L',
  pack: 'pct',
  can: 'lata',
  bottle: 'garrafa',
  box: 'cx',
  other: 'outro',
};

export const STOCK_STATUS_LABELS: Record<StockStatus, string> &
  Record<string, string> = {
  ok: 'Em estoque',
  low: 'Acabando',
  out: 'Zerado',
};
