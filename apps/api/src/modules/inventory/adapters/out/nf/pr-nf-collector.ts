import type { FetchLike } from './portal-client.js';
import { PortalCollector, qrParam } from './portal-page.js';

export class PrNfCollector extends PortalCollector {
  readonly info = {
    code: 'PR',
    label: 'Paraná',
    portal: 'fazenda.pr.gov.br/nfce',
    notes: 'Prioridade Fase 3 — QR NFC-e 4.00.',
  };

  constructor(fetcher?: FetchLike) {
    super({ domain: 'fazenda.pr.gov.br', allowHttp: true }, fetcher);
  }

  protected defaultUrl(key: string) {
    return `http://www.fazenda.pr.gov.br/nfce/qrcode?p=${qrParam(key)}`;
  }
}
