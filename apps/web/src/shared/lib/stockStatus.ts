import type { Theme } from '@mui/material/styles';
import { STOCK_STATUS_LABELS } from './constants';

export function getStockStatusColor(
  status: string | null | undefined,
  theme: Theme,
): string {
  if (status === 'out') return theme.palette.stock?.out || '#d32f2f';
  if (status === 'low') return theme.palette.stock?.low || '#ed6c02';
  return theme.palette.stock?.ok || '#2e7d32';
}

export function getStockStatusLabel(status: string): string {
  return STOCK_STATUS_LABELS[status] || status;
}
