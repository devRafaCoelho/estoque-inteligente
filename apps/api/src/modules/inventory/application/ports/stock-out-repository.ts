import type { DraftStatus } from '../../domain/draft-status.js';
import type { StockOut, StockOutSource } from '../../domain/stock-out.js';

export interface StockOutSummary {
  id: string;
  source: StockOutSource;
  status: DraftStatus;
  rawInput: string | null;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface StockOutPage {
  stockOuts: StockOutSummary[];
  nextCursor: string | null;
}

/** Toda consulta é restrita às baixas da própria pessoa. */
export interface StockOutRepository {
  create(stockOut: StockOut): Promise<void>;
  find(userId: string, id: string): Promise<StockOut | null>;
  /** Busca e trava a baixa até o fim da unidade de trabalho. */
  lock(userId: string, id: string): Promise<StockOut | null>;
  /**
   * Grava estado e itens e devolve o que ficou gravado.
   * Recusa se o registro gravado já não for rascunho.
   */
  save(stockOut: StockOut): Promise<StockOut>;
  cancelDrafts(userId: string, now: Date): Promise<number>;
  /** Mais recentes primeiro. Recusa um cursor inválido. */
  list(
    userId: string,
    query: { status: DraftStatus; limit: number; cursor?: string },
  ): Promise<StockOutPage>;
}
export const STOCK_OUT_REPOSITORY = Symbol('STOCK_OUT_REPOSITORY');
