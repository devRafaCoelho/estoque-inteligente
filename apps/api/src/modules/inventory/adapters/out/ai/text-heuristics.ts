import type { ParsedItem } from '../../../application/ports/text-parser.js';
import {
  isStockUnit,
  type ProductCategory,
  type StockUnit,
} from '../../../domain/quantity.js';

const UNIT_ALIASES = new Map<string, StockUnit>(
  (
    [
      ['un', 'un und unidade unidades u'],
      ['g', 'g gr grama gramas'],
      ['kg', 'kg kilo kilos quilo quilos'],
      ['ml', 'ml mililitro mililitros'],
      ['l', 'l lt litro litros'],
      ['pack', 'pack pct pacote pacotes'],
      ['can', 'can lata latas'],
      ['bottle', 'bottle garrafa garrafas'],
      ['box', 'box caixa caixas'],
    ] as const
  ).flatMap(([unit, aliases]) =>
    aliases.split(' ').map((alias): [string, StockUnit] => [alias, unit]),
  ),
);

// Termos longos primeiro, para o regex não capturar o "l" de "litro".
const UNIT_TOKEN =
  'quilos?|kilos?|quilo|kilo|kg|gramas?|grama|gr|g|mililitros?|ml|litros?|litro|lt|l|unidades?|unidade|und|un|u|pacotes?|pacote|pack|pct|latas?|lata|garrafas?|garrafa|caixas?|caixa|can|bottle|box';

const SPOKEN_QTY_TOKEN =
  'uma|umas|uns|um|duas|dois|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|meia|meio';
const QTY_TOKEN = `(?:(?:\\d+(?:[.,]\\d+)?)|(?:${SPOKEN_QTY_TOKEN}))`;

const SPOKEN_QUANTITIES = new Map<string, number>([
  ['um', 1],
  ['uma', 1],
  ['uns', 1],
  ['umas', 1],
  ['dois', 2],
  ['duas', 2],
  ['tres', 3],
  ['quatro', 4],
  ['cinco', 5],
  ['seis', 6],
  ['sete', 7],
  ['oito', 8],
  ['nove', 9],
  ['dez', 10],
  ['onze', 11],
  ['doze', 12],
  ['meio', 0.5],
  ['meia', 0.5],
]);

const CATEGORY_HINTS: [ProductCategory, string[]][] = [
  ['dairy', ['leite', 'queijo', 'iogurte', 'manteiga', 'requeijão']],
  [
    'beverages',
    ['água', 'agua', 'refrigerante', 'suco', 'cerveja', 'café', 'cafe'],
  ],
  [
    'cleaning',
    [
      'detergente',
      'sabão',
      'sabao',
      'amaciante',
      'desinfetante',
      'água sanitária',
      'agua sanitaria',
    ],
  ],
  [
    'hygiene',
    [
      'shampoo',
      'sabonete',
      'papel higiênico',
      'papel higienico',
      'creme dental',
    ],
  ],
  [
    'produce',
    ['banana', 'maçã', 'maca', 'tomate', 'alface', 'cenoura', 'fruta'],
  ],
  ['frozen', ['congelado', 'pizza', 'nugget']],
  [
    'grocery',
    [
      'arroz',
      'feijão',
      'feijao',
      'açúcar',
      'acucar',
      'sal',
      'macarrão',
      'macarrao',
      'óleo',
      'oleo',
      'azeite',
      'farinha',
    ],
  ],
];

export function normalizeUnit(raw: string): StockUnit {
  if (!raw) return 'un';
  const key = raw.toLowerCase().trim();
  return UNIT_ALIASES.get(key) ?? (isStockUnit(key) ? key : 'other');
}

export function guessCategory(name: string): ProductCategory {
  const lower = name.toLowerCase();
  return (
    CATEGORY_HINTS.find(([, words]) =>
      words.some((word) => lower.includes(word)),
    )?.[0] ?? 'other'
  );
}

const titleCase = (name: string) =>
  name
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');

const foldAccents = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '');

const parseQuantity = (raw: string) =>
  SPOKEN_QUANTITIES.get(foldAccents(raw.trim().toLowerCase())) ??
  Number(raw.replace(',', '.'));

const BOUNDARY = `(?:^|\\s)(?=${QTY_TOKEN}(?:\\s*(?:${UNIT_TOKEN})\\b)?(?:\\s+de)?\\s+[A-Za-zÀ-ú])`;
const QTY_FIRST = new RegExp(
  `^(${QTY_TOKEN})\\s*(?:(${UNIT_TOKEN})\\b\\s*)?(?:de\\s+)?(.+)$`,
  'i',
);
const NAME_FIRST = new RegExp(
  `^(.+?)\\s+(${QTY_TOKEN})\\s*(${UNIT_TOKEN})?$`,
  'i',
);

/** Quebra também texto contínuo, típico de ditado por voz. */
export function splitItemChunks(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const parts = cleaned
    .split(/\n|;|,(?![^()]*\))|\se\s/i)
    .map((part) => part.trim())
    .filter(Boolean);

  return parts.flatMap((part) => {
    const starts = [...part.matchAll(new RegExp(BOUNDARY, 'gi'))].map(
      (m) => m.index + m[0].length,
    );
    if (starts.length <= 1) return [part];
    return starts
      .map((from, i) => part.slice(from, starts[i + 1]).trim())
      .filter(Boolean);
  });
}

function parseChunk(chunk: string): ParsedItem | null {
  const qtyFirst = QTY_FIRST.exec(chunk);
  const nameFirst = qtyFirst ? null : NAME_FIRST.exec(chunk);

  if (!qtyFirst && !nameFirst) {
    const nameOnly = chunk.replace(/^(um|uma|uns|umas)\s+/i, '').trim();
    if (nameOnly.length < 2) return null;
    return {
      name: titleCase(nameOnly),
      quantity: 1,
      unit: 'un',
      category: guessCategory(nameOnly),
      unitPrice: null,
      confidence: 0.55,
    };
  }

  const [, quantityRaw = '', unitRaw, nameRaw = ''] = qtyFirst ?? [
    '',
    nameFirst?.[2],
    nameFirst?.[3],
    nameFirst?.[1],
  ];
  const quantity = parseQuantity(quantityRaw);
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const name = titleCase(nameRaw.replace(/^(de|do|da|dos|das)\s+/i, ''));
  if (name.length < 2) return null;

  return {
    name,
    quantity,
    unit: normalizeUnit(unitRaw ?? ''),
    category: guessCategory(name),
    unitPrice: null,
    confidence: unitRaw ? 0.8 : 0.65,
  };
}

/** Remove verbos de consumo: "dê baixa em 1kg de arroz" vira "1kg de arroz". */
export function stripConsumePreamble(text: string): string {
  const cleaned = foldAccents(text)
    .replace(
      /(?:^|[\s,;])(?:por\s+favor[,.]?\s*)?(?:(?:de|dar|dei|vamos)\s+)?(?:baixa|baixar|baixe)(?:\s+em)?\b/gi,
      ' ',
    )
    .replace(/\b(usei|consumi|consumir|consumo)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:de|em|do|da|dos|das)\s+/i, '')
    .trim();
  return cleaned || text.trim();
}

export function heuristicItems(text: string, consume = false): ParsedItem[] {
  const source = consume ? stripConsumePreamble(text) || text : text;
  return splitItemChunks(source.replace(/\bcomprei\b/gi, '')).flatMap(
    (chunk) => parseChunk(chunk) ?? [],
  );
}

/** Indica se a IA provavelmente juntou vários itens num nome só. */
export function looksCollapsed(
  item: { name: string },
  heuristic: readonly { name: string }[],
): boolean {
  const name = item.name.toLowerCase();
  if (!name || heuristic.length < 2) return false;
  const hits = heuristic.filter((candidate) => {
    const token = candidate.name.toLowerCase().split(/\s+/)[0];
    return token && name.includes(token);
  });
  return (
    hits.length >= 2 ||
    /\d/.test(name) ||
    new RegExp(`\\b(?:${SPOKEN_QTY_TOKEN})\\b`, 'i').test(name)
  );
}
