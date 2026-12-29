import type { StockStatus } from '@estoque/contracts';

export function stockStatus(quantity: number, minimum: number): StockStatus {
  if (quantity <= 0) return 'out';
  return quantity <= minimum ? 'low' : 'ok';
}
