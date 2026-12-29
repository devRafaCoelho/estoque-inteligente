import type {
  CollectedNf,
  NfCollector,
} from '../../../application/ports/nf-collector.js';

/** Leitor fixo para desenvolvimento e testes (`NF_MOCK_COLLECTOR`). */
export class MockNfCollector implements NfCollector {
  readonly info = { code: 'mock', label: 'mock', portal: '', notes: '' };

  async collect(): Promise<CollectedNf> {
    return {
      items: [
        {
          name: 'Arroz tipo 1',
          quantity: 1,
          unit: 'kg',
          unitPrice: 6.49,
          sortOrder: 0,
        },
        {
          name: 'Leite integral',
          quantity: 2,
          unit: 'un',
          unitPrice: 4.99,
          sortOrder: 1,
        },
        {
          name: 'Feijão carioca',
          quantity: 1,
          unit: 'kg',
          unitPrice: 7.29,
          sortOrder: 2,
        },
      ],
      storeName: 'Mercado (mock NF-e)',
      consultaUrl: null,
      collector: 'mock',
    };
  }
}
