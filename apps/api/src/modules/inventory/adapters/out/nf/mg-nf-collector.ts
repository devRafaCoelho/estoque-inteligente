import type { FetchLike } from './portal-client.js';
import { PortalCollector } from './portal-page.js';

export class MgNfCollector extends PortalCollector {
  readonly info = {
    code: 'MG',
    label: 'Minas Gerais',
    portal: 'portalsped.fazenda.mg.gov.br',
    notes: 'Consulta via QR ou chave.',
  };

  constructor(fetcher?: FetchLike) {
    super({ domain: 'fazenda.mg.gov.br' }, fetcher);
  }

  protected defaultUrl(key: string) {
    return `https://portalsped.fazenda.mg.gov.br/portalnfce/sistema/qrcode.xhtml?p=${encodeURIComponent(key)}`;
  }
}
