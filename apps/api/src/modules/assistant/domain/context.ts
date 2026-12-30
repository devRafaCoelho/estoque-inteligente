import { brl, normalize, signedPercent } from './text.js';

const MAX_PRODUCTS = 40;
const MAX_LIST_ITEMS = 15;
const MAX_TIPS = 3;
const MAX_NAMES = 8;

export type StockLevel = 'ok' | 'low' | 'out';

export interface HomeProduct {
  readonly id: string;
  readonly name: string;
  readonly quantity: number;
  readonly unit: string;
  readonly minQuantity: number;
  readonly status: StockLevel;
}

export interface ListItem {
  readonly name: string;
  readonly quantity: number | null;
  readonly unit: string;
}

export interface MonthSpend {
  readonly total: number;
  readonly count: number;
  readonly previousTotal: number;
  readonly deltaPercent: number;
  readonly projectedTotal: number;
}

export interface Spending {
  readonly month: MonthSpend;
  readonly byCategory: readonly { category: string; total: number }[];
}

export interface Tip {
  readonly id: string;
  readonly severity: string;
  readonly message: string;
  readonly source: string | null;
  readonly category: string | null;
}

export interface HomeSnapshot {
  readonly products: readonly HomeProduct[];
  readonly pending: readonly ListItem[];
  readonly spending: Spending | null;
  /** `null` quando as dicas não puderam ser lidas. */
  readonly tips: readonly Tip[] | null;
}

export interface ContextStats {
  ok: number;
  low: number;
  out: number;
  total: number;
}

export interface ChatContext {
  readonly text: string;
  readonly stats: ContextStats;
  readonly products: readonly HomeProduct[];
  readonly pending: readonly string[];
  readonly spending: Spending | null;
  /** `null` quando as dicas não puderam ser lidas. */
  readonly tips: readonly Tip[] | null;
}

const LABEL: Record<StockLevel, string> = {
  out: 'zerado',
  low: 'baixo',
  ok: 'ok',
};
const RANK: Record<StockLevel, number> = { out: 0, low: 1, ok: 2 };

const summary = (s: ContextStats) =>
  `${s.ok} ok, ${s.low} baixo, ${s.out} zerado`;

export function buildContext(data: HomeSnapshot): ChatContext {
  const { products, spending, tips } = data;
  const stats: ContextStats = { ok: 0, low: 0, out: 0, total: products.length };
  for (const p of products) stats[p.status] += 1;

  const productLines = [...products]
    .sort((a, b) => RANK[a.status] - RANK[b.status] || a.quantity - b.quantity)
    .slice(0, MAX_PRODUCTS)
    .map(
      (p) =>
        `- ${p.name}: ${p.quantity} ${p.unit} (${LABEL[p.status]}; mín. ${p.minQuantity})`,
    );
  const pending = data.pending.slice(0, MAX_LIST_ITEMS);
  const listLines = pending.map((i) =>
    i.quantity === null
      ? `- ${i.name}`
      : `- ${i.name} (${i.quantity} ${i.unit})`,
  );
  const m = spending?.month;
  const categories = (spending?.byCategory ?? []).slice(0, 3);
  const shownTips = (tips ?? []).slice(0, MAX_TIPS);

  const lines = [
    '## Estoque (produtos ativos)',
    `Resumo: ${summary(stats)} (total ${stats.total}).`,
    ...(productLines.length
      ? productLines
      : ['- Nenhum produto ativo cadastrado.']),
    ...(stats.total > MAX_PRODUCTS
      ? [
          `(… +${stats.total - MAX_PRODUCTS} produtos omitidos; priorize out/low acima)`,
        ]
      : []),
    '',
    '## Lista de compras (pendentes)',
    ...(listLines.length
      ? listLines
      : ['- Lista vazia ou sem itens pendentes.']),
    '',
    '## Financeiro (mês atual)',
    ...(m
      ? [
          `- Gasto do mês: ${brl(m.total)} (${m.count} compra(s))`,
          `- Mês anterior: ${brl(m.previousTotal)} (delta ${m.deltaPercent}%)`,
          `- Projeção do mês: ${brl(m.projectedTotal)}`,
        ]
      : ['- Sem dados financeiros.']),
    ...(categories.length ? ['Top categorias:'] : []),
    ...categories.map((c) => `- ${c.category}: ${brl(c.total)}`),
    ...(shownTips.length ? ['Dicas:'] : []),
    ...shownTips.map((t) => `- ${t.message}`),
  ];
  return {
    text: lines.join('\n'),
    stats,
    products,
    pending: pending.map((i) => i.name),
    spending,
    tips,
  };
}

export const emptyContext = (): ChatContext => ({
  ...buildContext({ products: [], pending: [], spending: null, tips: null }),
  text: 'Sem dados de contexto disponíveis no momento.',
});

const QUESTION_PATTERNS = [
  /quanto(?:s)?\s+de\s+(.+?)(?:\s+eu\s+tenho|\s+ainda|\s+tem|\?|$)/,
  /(?:eu\s+)?tenho(?:\s+de)?\s+(.+?)(?:\s+ainda|\?|$)/,
  /estoque\s+(?:de\s+)?(.+?)(?:\?|$)/,
];

/** Produto citado na pergunta; nomes mais longos têm prioridade. */
export function findProduct(
  question: string,
  products: readonly HomeProduct[],
): HomeProduct | null {
  const q = normalize(question);
  if (!q || !products.length) return null;
  const named = products
    .map((product) => ({ product, name: normalize(product.name) }))
    .sort((a, b) => b.name.length - a.name.length);

  const exact = named.find((n) => n.name.length >= 3 && q.includes(n.name));
  if (exact) return exact.product;
  const partial = named.find((n) =>
    n.name.split(' ').some((t) => t.length >= 4 && q.includes(t)),
  );
  if (partial) return partial.product;

  for (const pattern of QUESTION_PATTERNS) {
    const needle = normalize(pattern.exec(q)?.[1] ?? '')
      .replace(/\b(eu|tenho|ainda|hoje)\b/g, '')
      .trim();
    if (needle.length < 3) continue;
    const found = named.find(
      (n) =>
        n.name.includes(needle) || needle.includes(n.name.split(' ')[0] ?? ''),
    );
    if (found) return found.product;
  }
  return null;
}

function productAnswer(p: HomeProduct): string {
  const amount = `${p.quantity} ${p.unit} de ${p.name}`;
  if (p.status === 'out') {
    return `Você está sem ${p.name} no estoque (0 ${p.unit}).`;
  }
  if (p.status === 'low') {
    return `Você tem ${amount} — estoque baixo (mínimo ${p.minQuantity} ${p.unit}).`;
  }
  return `Você tem ${amount} no estoque (ok).`;
}

/** Resposta determinística, montada só com os dados do contexto. */
export function answerFromContext(question: string, c: ChatContext): string {
  const product = findProduct(question, c.products);
  if (product) return productAnswer(product);

  const q = normalize(question);
  const m = c.spending?.month;
  if (
    m &&
    /gast|financ|compr(a|ei|as)|quanto\s+(foi|saiu)|mes\b|orcament|projec/.test(
      q,
    )
  ) {
    let reply = `Neste mês você gastou ${brl(m.total)} em ${m.count === 1 ? '1 compra' : `${m.count} compra(s)`}.`;
    if (m.previousTotal > 0) {
      reply += ` No mês anterior foram ${brl(m.previousTotal)} (${signedPercent(m.deltaPercent)}).`;
    }
    if (m.projectedTotal > 0) {
      reply += ` Na projeção atual, o mês fecha em torno de ${brl(m.projectedTotal)}.`;
    }
    const tip = c.tips?.[0];
    return tip ? `${reply} ${tip.message}` : reply;
  }

  if (/lista|comprar|preciso\s+compr/.test(q)) {
    if (!c.pending.length) {
      return 'Sua lista de compras não tem itens pendentes no momento.';
    }
    const extra =
      c.pending.length > MAX_NAMES
        ? ` e mais ${c.pending.length - MAX_NAMES}`
        : '';
    return `Na lista pendente: ${c.pending.slice(0, MAX_NAMES).join(', ')}${extra}.`;
  }

  if (
    /acaband|zerad|baixo|faltand|em atencao|critico|urgenc/.test(q) ||
    (/estoque|produt/.test(q) && !/quanto\s+de\b/.test(q))
  ) {
    const group = (level: StockLevel, label: string) => {
      const names = c.products
        .filter((p) => p.status === level)
        .slice(0, MAX_NAMES)
        .map((p) => p.name);
      return names.length
        ? [`${names.length} ${label}: ${names.join(', ')}`]
        : [];
    };
    const parts = [...group('out', 'zerado(s)'), ...group('low', 'baixo(s)')];
    return parts.length
      ? `Atenção no estoque — ${parts.join('; ')}. Resumo: ${summary(c.stats)}.`
      : `Seu estoque está em dia: ${c.stats.ok} produto(s) ok, nenhum baixo ou zerado.`;
  }

  const topics = m
    ? `, da lista de compras ou dos gastos (${brl(m.total)} neste mês)`
    : ' ou da lista de compras';
  return `Posso falar do seu estoque (${summary(c.stats)})${topics}. O que você quer saber?`;
}
