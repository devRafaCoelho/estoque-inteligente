import type { FetchLike } from './portal-client.js';
import { PortalCollector, qrParam } from './portal-page.js';

export class RjNfCollector extends PortalCollector {
  readonly info = {
    code: 'RJ',
    label: 'Rio de Janeiro',
    portal: 'consultadfe.fazenda.rj.gov.br',
    notes: 'Prioridade Fase 3 — portal consultaDFe.',
  };

  constructor(fetcher?: FetchLike) {
    super({ domain: 'fazenda.rj.gov.br' }, fetcher);
  }

  protected defaultUrl(key: string) {
    return `https://consultadfe.fazenda.rj.gov.br/consultaNFCe/QRCode?p=${qrParam(key)}`;
  }
}
