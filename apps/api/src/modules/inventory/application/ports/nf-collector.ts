import type { NfQrInput } from '../../domain/nf-access-key.js';
import type { StockUnit } from '../../domain/quantity.js';

export interface NfItem {
  name: string;
  quantity: number;
  unit: StockUnit;
  unitPrice: number | null;
  sortOrder: number;
}

export interface CollectedNf {
  items: NfItem[];
  storeName: string | null;
  consultaUrl: string | null;
  collector: string;
}

/** Dados de cobertura informados por cada leitor. */
export interface NfCollectorInfo {
  code: string;
  label: string;
  portal: string;
  notes: string;
  requiresFullQr?: boolean;
}

export interface NfCollector {
  readonly info: NfCollectorInfo;
  /** Lança `NfCollectionError` quando a nota não pode ser lida. */
  collect(input: NfQrInput): Promise<CollectedNf>;
}
