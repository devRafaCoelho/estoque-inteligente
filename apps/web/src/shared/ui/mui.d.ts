import type { StockStatus } from '@estoque/contracts';

declare module '@mui/material/styles' {
  interface Palette {
    stock: Record<StockStatus, string>;
  }
  interface PaletteOptions {
    stock?: Record<StockStatus, string>;
  }
}
