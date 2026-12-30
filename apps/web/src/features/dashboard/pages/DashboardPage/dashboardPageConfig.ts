import type { StockStatus } from '@estoque/contracts';
export const DASHBOARD_PAGE_CONFIG = {
  paths: {
    chat: '/chat',
    intake: '/entrada',
    stockOut: '/baixa',
    shopping: '/lista-compras',
    products: '/produtos',
    productCreate: '/entrada?mode=manual',
    finance: '/financeiro',
    notifications: '/notificacoes',
    product: (id: string) => `/produtos/${id}`,
  },
  locale: 'pt-BR',
  currency: 'BRL',
  stockStatus: {
    ok: 'ok',
    low: 'low',
    out: 'out',
  } satisfies Record<StockStatus, StockStatus>,
};
