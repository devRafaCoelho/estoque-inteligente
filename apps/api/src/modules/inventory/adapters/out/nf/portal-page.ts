import { load } from 'cheerio';
import type {
  CollectedNf,
  NfCollector,
  NfCollectorInfo,
} from '../../../application/ports/nf-collector.js';
import { NfCollectionError } from '../../../domain/errors.js';
import type { NfQrInput } from '../../../domain/nf-access-key.js';
import { parseNfHtml } from './nf-html-parser.js';
import {
  PortalClient,
  type CookieJar,
  type FetchLike,
  type PortalPolicy,
} from './portal-client.js';

export function assertUsable(html: string): void {
  if (/captcha|recaptcha|acesso\s+negado|cloudflare|anti.?robo/i.test(html)) {
    throw new NfCollectionError(
      'nf_captcha',
      'O portal da SEFAZ pediu captcha ou bloqueou a consulta. Use a foto da nota.',
    );
  }
  if (
    /Problema\(s\) apresentado\(s\) no QR Code|Hash do QR Code n/i.test(html)
  ) {
    throw new NfCollectionError(
      'nf_invalid_qr',
      'QR da Bahia incompleto ou inválido. Escaneie o QR da nota de novo ou use a foto.',
    );
  }
  if (/URL para consulta da NFC-e, via QRCode, não informada/i.test(html)) {
    throw new NfCollectionError(
      'nf_invalid_qr',
      'URL do QR da Bahia ausente. Escaneie o QR completo ou use a foto da nota.',
    );
  }
}

export function toCollected(
  html: string,
  url: string,
  collector: string,
  emptyMessage = 'Consultei a nota, mas não encontrei itens legíveis. Use a foto da nota.',
): CollectedNf {
  const parsed = parseNfHtml(html);
  if (!parsed.items.length) {
    throw new NfCollectionError('nf_empty_items', emptyMessage, {
      consultaUrl: url,
    });
  }
  return { ...parsed, consultaUrl: url, collector };
}

export const qrParam = (key: string) => encodeURIComponent(`${key}|2|1|1|`);

/** Fluxo comum: abre a página do QR, segue um iframe opcional e lê o HTML. */
export abstract class PortalCollector implements NfCollector {
  abstract readonly info: NfCollectorInfo;
  protected readonly client: PortalClient;

  constructor(policy: PortalPolicy, fetcher?: FetchLike) {
    this.client = new PortalClient(policy, fetcher);
  }

  protected abstract defaultUrl(key: string): string;

  /** Um QR com endereço fora da lista usa o endereço padrão da UF. */
  urlFor({ key, qrContent }: NfQrInput): string {
    return this.client.allowed(qrContent) ?? this.defaultUrl(key.value);
  }

  async collect(input: NfQrInput): Promise<CollectedNf> {
    const cookies: CookieJar = new Map();
    let page = await this.client.request(this.urlFor(input), { cookies });
    const src = /<iframe[^>]+src=["']([^"']+)["']/i.exec(page.text)?.[1];
    if (src && URL.canParse(src, page.url)) {
      page = await this.client.request(new URL(src, page.url).href, {
        cookies,
      });
    }
    assertUsable(page.text);
    return toCollected(page.text, page.url, this.info.code);
  }
}

/** Monta o POST de um formulário ASP.NET WebForms. */
export function aspNetPost(
  html: string,
  pageUrl: string,
  button: { id?: string; name?: string; value?: string },
): { url: string; form: string } | null {
  const $ = load(html);
  const form = $('form').first();
  if (!form.length) return null;
  const action = form.attr('action') || pageUrl;
  const url = URL.canParse(action, pageUrl)
    ? new URL(action, pageUrl).href
    : pageUrl;

  const params = new URLSearchParams();
  form.find('input').each((_, el) => {
    const name = $(el).attr('name');
    const type = ($(el).attr('type') || 'text').toLowerCase();
    if (!name || ['submit', 'button', 'image', 'reset'].includes(type)) return;
    params.set(name, $(el).attr('value') ?? '');
  });

  let clicked = button.id ? form.find(`#${button.id}`).first() : null;
  if (!clicked?.length && button.name) {
    clicked = form
      .find(`input[name="${button.name}"], button[name="${button.name}"]`)
      .first();
  }
  if (!clicked?.length && button.value) {
    clicked = form
      .find('input[type=submit], input[type=button], button')
      .filter(
        (_, el) =>
          $(el).attr('value') === button.value ||
          $(el).text().trim() === button.value,
      )
      .first();
  }
  if (clicked?.length) {
    const name = clicked.attr('name');
    if (name) params.set(name, clicked.attr('value') ?? button.value ?? '');
  } else if (button.name) {
    params.set(button.name, button.value ?? '');
  } else {
    return null;
  }
  return { url, form: params.toString() };
}
