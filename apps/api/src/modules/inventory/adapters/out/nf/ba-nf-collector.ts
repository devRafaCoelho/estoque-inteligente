import { load } from 'cheerio';
import type {
  CollectedNf,
  NfCollector,
} from '../../../application/ports/nf-collector.js';
import { NfCollectionError } from '../../../domain/errors.js';
import type { NfQrInput } from '../../../domain/nf-access-key.js';
import { parseNfHtml } from './nf-html-parser.js';
import {
  PortalClient,
  type CookieJar,
  type FetchLike,
  type PortalResponse,
} from './portal-client.js';
import { aspNetPost, assertUsable, toCollected } from './portal-page.js';

function checked(page: PortalResponse): PortalResponse {
  assertUsable(page.text);
  const info = load(page.text)('#lblInformacao')
    .text()
    .replace(/\s+/g, ' ')
    .trim();
  if (!info) return page;
  const extra = { portalMessage: info };
  if (
    /CSC|hash|QRCode|QR Code|chave|inv[aá]lid|inexistent|n[aã]o informad/i.test(
      info,
    )
  ) {
    throw new NfCollectionError(
      'nf_invalid_qr',
      `Portal da Bahia: ${info}. Escaneie o QR completo da nota ou use a foto.`,
      extra,
    );
  }
  throw new NfCollectionError(
    'nf_collector_failed',
    `Portal da Bahia rejeitou a consulta: ${info}. Use a foto da nota.`,
    extra,
  );
}

const hasItems = (page: PortalResponse) =>
  parseNfHtml(page.text).items.length > 0;

/** A Bahia exige o QR completo e pode esconder os itens atrás de abas. */
export class BaNfCollector implements NfCollector {
  readonly info = {
    code: 'BA',
    label: 'Bahia',
    portal: 'nfe.sefaz.ba.gov.br',
    notes: 'Exige QR completo (chave + CSC/hash).',
    requiresFullQr: true,
  };
  private readonly client: PortalClient;

  constructor(fetcher?: FetchLike) {
    this.client = new PortalClient(
      { domain: 'sefaz.ba.gov.br', allowHttp: true },
      fetcher,
    );
  }

  async collect({ qrContent }: NfQrInput): Promise<CollectedNf> {
    const url = this.client.allowed(qrContent);
    if (!url) {
      throw new NfCollectionError(
        'nf_ba_qr_required',
        'Para notas da Bahia, escaneie o QR completo da nota (a chave sozinha não basta). Ou use a foto.',
        { stateCode: 'BA' },
      );
    }
    const cookies: CookieJar = new Map();
    let page = checked(await this.client.request(url, { cookies }));
    const submit = async (post: { url: string; form: string } | null) => {
      if (!post) return;
      page = checked(
        await this.client.request(post.url, {
          form: post.form,
          cookies,
          referer: page.url,
        }),
      );
    };

    if (
      !hasItems(page) &&
      !/\btable_produtos\b|formo-prod-serv-descricao|\btxtTit\b/i.test(
        page.text,
      )
    ) {
      await submit(
        aspNetPost(page.text, page.url, { value: 'Visualizar em Abas' }),
      );
    }
    if (!hasItems(page)) {
      await submit(
        aspNetPost(page.text, page.url, {
          id: 'btn_aba_produtos',
          name: 'btn_aba_produtos',
        }),
      );
    }
    return toCollected(
      page.text,
      page.url,
      'BA',
      'Consultei a nota na Bahia, mas não encontrei itens legíveis. Use a foto da nota.',
    );
  }
}
