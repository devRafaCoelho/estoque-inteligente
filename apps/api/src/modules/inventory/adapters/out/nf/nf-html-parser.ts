import { load } from 'cheerio';
import type { NfItem } from '../../../application/ports/nf-collector.js';
import type { StockUnit } from '../../../domain/quantity.js';

const UNITS = new Map<string, StockUnit>(
  (
    [
      ['un', 'un und unidade unidades'],
      ['kg', 'kg kilo kilos'],
      ['g', 'g gr grama gramas'],
      ['l', 'l lt litro litros'],
      ['ml', 'ml'],
      ['pack', 'pct pc pacote pack'],
      ['box', 'cx caixa box'],
    ] as const
  ).flatMap(([unit, names]) =>
    names.split(' ').map((n): [string, StockUnit] => [n, unit]),
  ),
);

export function parseNumber(raw: string): number | null {
  const text = raw
    .replace(/[^\d,.-]/g, '')
    .replace(/\.(?=\d{3}(?:\D|$))/g, '')
    .replace(',', '.');
  if (!/\d/.test(text)) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export const normalizeNfUnit = (raw: string): StockUnit =>
  UNITS.get(
    raw
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim(),
  ) ?? 'un';

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

function item(
  name: string,
  quantity: number,
  unit: StockUnit,
  price: number | null,
  sortOrder: number,
): NfItem[] {
  if (quantity < 0.001 || quantity > 999_999_999) return [];
  return [
    {
      name,
      quantity,
      unit,
      unitPrice:
        price !== null && price >= 0 && price <= 9_999_999_999 ? price : null,
      sortOrder,
    },
  ];
}

/** Extrai loja e itens das páginas de consulta de NFC-e. */
export function parseNfHtml(html: string): {
  items: NfItem[];
  storeName: string | null;
} {
  const $ = load(html);
  let items: NfItem[] = [];

  // Padrão de SP e portais semelhantes.
  $('.txtTit').each((index, el) => {
    const row = $(el).closest('tr');
    const root = row.length ? row : $(el).parent();
    const name = clean($(el).text());
    if (!name) return;
    const read = (a: string, b: string) =>
      root.find(a).first().text() || root.find(b).first().text();
    items.push(
      ...item(
        name,
        parseNumber(read('.Rqtd', '.qtd').replace(/qtde\.?:?/i, '')) || 1,
        normalizeNfUnit(read('.RUN', '.un').replace(/un:?/i, '')),
        parseNumber(
          read('.RvlUnit', '.valor').replace(/vl\.?\s*unit\.?:?/i, ''),
        ),
        index,
      ),
    );
  });

  // Padrão da Bahia.
  if (!items.length) {
    $('.table_produtos').each((index, el) => {
      const root = $(el);
      const read = (field: string) =>
        root.find(`.formo-prod-serv-${field}`).first().text();
      const name = clean(read('descricao'));
      if (!name) return;
      const quantity = parseNumber(read('qtd')) || 1;
      let price = parseNumber(
        root.find('.formo-prod-serv-vu, .formo-prod-serv-vun').first().text(),
      );
      if (price === null) {
        const total = parseNumber(read('vb'));
        if (total !== null && quantity > 0) price = total / quantity;
      }
      items.push(
        ...item(name, quantity, normalizeNfUnit(read('uc')), price, index),
      );
    });
  }

  // Último recurso: linhas de tabela.
  if (!items.length) {
    items = $('table tr')
      .toArray()
      .flatMap((tr, index) => {
        const cells = $(tr)
          .find('td')
          .toArray()
          .map((td) => clean($(td).text()))
          .filter(Boolean);
        const [name = '', qty, unit = ''] = cells;
        if (
          qty === undefined ||
          name.length < 2 ||
          /^(item|código|descricao|descrição|produto)$/i.test(name)
        ) {
          return [];
        }
        return item(
          name,
          parseNumber(qty) || 1,
          normalizeNfUnit(unit),
          parseNumber(cells.slice(2).find((c) => /\d/.test(c)) ?? ''),
          index,
        );
      });
  }

  const store =
    $('#u20').text().trim() ||
    $('.txtTopo').first().text().trim() ||
    $('.formo-nfe-razao-social, .razaoSocial').first().text().trim() ||
    $('title').text().trim();
  return { items, storeName: store && store.length < 200 ? store : null };
}
