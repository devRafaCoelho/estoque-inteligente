import type { FetchLike } from './portal-client.js';
import { PortalCollector, qrParam } from './portal-page.js';

export class SpNfCollector extends PortalCollector {
  readonly info = {
    code: 'SP',
    label: 'São Paulo',
    portal: 'nfce.fazenda.sp.gov.br',
    notes: 'Consulta via QR ou chave.',
  };

  constructor(fetcher?: FetchLike) {
    super({ domain: 'fazenda.sp.gov.br' }, fetcher);
  }

  protected defaultUrl(key: string) {
    return `https://www.nfce.fazenda.sp.gov.br/qrcode?p=${qrParam(key)}`;
  }
}
