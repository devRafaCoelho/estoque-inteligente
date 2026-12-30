import {
  DAY_MS,
  HOUR_MS,
  isTypeEnabled,
  type AlertDraft,
  type NotificationPayload,
  type NotificationPreferences,
  type NotificationType,
} from './notification.js';

const DEDUP_MS = 72 * HOUR_MS;
const TITLE_MAX = 200;
const NUDGE_ITEMS = 8;

export interface StockEstimate {
  readonly outCount: number;
  readonly avgWeeklyUsage: number | null;
  readonly expectedCycleDays: number | null;
  readonly lastConsumedAt: string | null;
  readonly daysSinceLastOut: number | null;
  readonly overdueDays: number | null;
  readonly isOverdue: boolean;
  readonly source: 'movements' | 'product' | 'repurchase_days' | null;
  readonly suggestedQuantity: number | null;
}

export interface StockItem {
  readonly id: string;
  readonly name: string;
  readonly unit: string;
  readonly quantity: number;
  readonly minQuantity: number;
  readonly repurchaseDays: number | null;
  readonly lastPurchasedAt: Date | null;
  readonly estimate: StockEstimate | null;
}

export interface StockSnapshot {
  readonly items: readonly StockItem[];
  /** Última baixa de qualquer membro do escopo. */
  readonly lastOutAt: Date | null;
}

export interface RecentAlert {
  readonly type: NotificationType;
  readonly productId: string | null;
  readonly createdAt: Date;
}

type Candidate = { item: StockItem; estimate: StockEstimate };

/** Desde quando os alertas anteriores importam para o planejamento. */
export const historyStart = (prefs: NotificationPreferences, now: Date) =>
  new Date(now.getTime() - Math.max(DEDUP_MS, prefs.nudgeWindow.ms));

const days = (n: number | null) => `${n} dia${n === 1 ? '' : 's'}`;
const qty = (n: number, unit: string) => `${n} ${unit || 'un'}`;
const keyOf = (type: NotificationType, productId: string | null) =>
  `${type}:${productId ?? ''}`;

/** Mantém o sufixo visível quando o nome do produto é longo demais. */
function titled(name: string, suffix: string): string {
  const room = TITLE_MAX - suffix.length;
  const shown = name.length > room ? `${name.slice(0, room - 1)}…` : name;
  return `${shown}${suffix}`;
}

function stockAlert(item: StockItem): AlertDraft | null {
  const out = item.quantity <= 0;
  if (!out && item.quantity > item.minQuantity) return null;
  return {
    type: out ? 'out_of_stock' : 'low_stock',
    title: titled(item.name, out ? ' acabou' : ' está acabando'),
    body: out
      ? `O item "${item.name}" está com estoque zerado.`
      : `Restam ${qty(item.quantity, item.unit)} (mínimo ${qty(item.minQuantity, item.unit)}).`,
    productId: item.id,
    payload: {
      action: 'open_product',
      productId: item.id,
      quantity: item.quantity,
      unit: item.unit,
      minQuantity: item.minQuantity,
      stockStatus: out ? 'out' : 'low',
    },
  };
}

function repurchaseAlert(item: StockItem, now: Date): AlertDraft | null {
  const cycle = item.repurchaseDays;
  if (cycle === null || cycle < 1 || !item.lastPurchasedAt) return null;
  const since = now.getTime() - item.lastPurchasedAt.getTime();
  if (!(since >= cycle * DAY_MS)) return null;
  const elapsed = Math.floor(since / DAY_MS);
  return {
    type: 'repurchase_reminder',
    title: titled(item.name, ': recompra sugerida'),
    body: `A última vez que você comprou "${item.name}" foi há ${days(elapsed)} (ciclo de ${cycle} dias).`,
    productId: item.id,
    payload: {
      action: 'open_product',
      productId: item.id,
      repurchaseDays: cycle,
      lastPurchasedAt: item.lastPurchasedAt.toISOString(),
      daysSincePurchase: elapsed,
      quantity: item.quantity,
      unit: item.unit,
    },
  };
}

const suggestion = ({ estimate }: Candidate) =>
  estimate.suggestedQuantity === null
    ? {}
    : { suggestedQuantity: estimate.suggestedQuantity };

function nudgePayload(
  candidates: readonly Candidate[],
  nudgeDays: number,
  extra: NotificationPayload = {},
): NotificationPayload {
  const shown = candidates.slice(0, NUDGE_ITEMS);
  const hasUsual = shown.some((c) => c.estimate.suggestedQuantity !== null);
  const [only] = candidates.length === 1 ? candidates : [];
  return {
    action: hasUsual ? 'quick_consume_usual' : 'open_quick_consume',
    nudgeDays,
    overdueCount: candidates.length,
    productIds: candidates.map((c) => c.item.id),
    items: shown.map((c) => ({
      productId: c.item.id,
      name: c.item.name,
      daysSinceLastOut: c.estimate.daysSinceLastOut,
      expectedCycleDays: c.estimate.expectedCycleDays,
      avgWeeklyUsage: c.estimate.avgWeeklyUsage,
      unit: c.item.unit || null,
      ...suggestion(c),
    })),
    ...(only && {
      productId: only.item.id,
      unit: only.item.unit || null,
      ...suggestion(only),
    }),
    ...extra,
  };
}

function joinNames(names: readonly string[]): string {
  if (names.length > 3) {
    return `${names.slice(0, 3).join(', ')} e mais ${names.length - 3}`;
  }
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
}

const singleId = (candidates: readonly Candidate[]) =>
  candidates.length === 1 ? (candidates[0]?.item.id ?? null) : null;

function overdueNudge(
  candidates: readonly Candidate[],
  windowDays: number,
): AlertDraft | null {
  const overdue = candidates
    .filter(
      ({ estimate: e }) =>
        e.isOverdue &&
        (e.source === 'movements' ||
          e.source === 'product' ||
          (e.source === 'repurchase_days' && e.lastConsumedAt !== null)),
    )
    .sort(
      (a, b) =>
        (b.estimate.overdueDays ?? 0) - (a.estimate.overdueDays ?? 0) ||
        b.estimate.outCount - a.estimate.outCount ||
        (b.estimate.daysSinceLastOut ?? 0) -
          (a.estimate.daysSinceLastOut ?? 0) ||
        a.item.name.localeCompare(b.item.name),
    );
  const [first] = overdue;
  if (!first) return null;
  const single = overdue.length === 1;
  return {
    type: 'missing_consumption',
    title: single
      ? 'Baixa em atraso no padrão de uso'
      : `${overdue.length} itens sem baixa no ritmo usual`,
    body: single
      ? `Você costuma registrar baixa em "${first.item.name}" com mais frequência — faz ${days(first.estimate.daysSinceLastOut)} sem movimento.`
      : `${joinNames(overdue.map((c) => c.item.name))} estão além do intervalo usual de consumo. Quer registrar o que usou?`,
    productId: singleId(overdue),
    payload: nudgePayload(overdue, windowDays),
  };
}

function generalNudge(
  stock: StockSnapshot,
  candidates: readonly Candidate[],
  prefs: NotificationPreferences,
  now: Date,
): AlertDraft | null {
  const window = prefs.nudgeWindow;
  if (stock.lastOutAt && stock.lastOutAt >= window.start(now)) return null;
  const withStock = stock.items.filter((i) => i.quantity > 0).length;
  if (!withStock) return null;
  const known = candidates
    .filter(
      ({ item, estimate: e }) =>
        item.quantity > 0 &&
        (e.avgWeeklyUsage !== null || e.expectedCycleDays !== null),
    )
    .sort(
      (a, b) =>
        (b.estimate.avgWeeklyUsage ?? 0) - (a.estimate.avgWeeklyUsage ?? 0) ||
        a.item.name.localeCompare(b.item.name),
    );
  return {
    type: 'consumption_nudge',
    title: 'Não esqueceu de dar baixa?',
    body: stock.lastOutAt
      ? `Faz ${window.days} dias sem nenhuma baixa no estoque — quer revisar o que usou?`
      : 'Você ainda não registrou baixas. Quando consumir algo, registre para manter o estoque atualizado.',
    productId: singleId(known),
    payload: nudgePayload(known, window.days, { productsWithStock: withStock }),
  };
}

const isNudge = (type: NotificationType) =>
  type === 'consumption_nudge' || type === 'missing_consumption';

/** Decide quais alertas novos devem existir agora. */
export function planAlerts(input: {
  stock: StockSnapshot;
  preferences: NotificationPreferences;
  recent: readonly RecentAlert[];
  now: Date;
}): AlertDraft[] {
  const { stock, preferences: prefs, recent, now } = input;
  const seen = new Set(
    recent
      .filter((r) => now.getTime() - r.createdAt.getTime() <= DEDUP_MS)
      .map((r) => keyOf(r.type, r.productId)),
  );

  const alerts: AlertDraft[] = [];
  for (const item of stock.items) {
    for (const alert of [stockAlert(item), repurchaseAlert(item, now)]) {
      if (
        alert &&
        isTypeEnabled(prefs, alert.type) &&
        !seen.has(keyOf(alert.type, alert.productId))
      ) {
        alerts.push(alert);
      }
    }
  }

  const nudged = recent.some(
    (r) => isNudge(r.type) && prefs.nudgeWindow.covers(r.createdAt, now),
  );
  if (prefs.consumptionNudge && !nudged) {
    const candidates = stock.items.flatMap((item) =>
      item.estimate ? [{ item, estimate: item.estimate }] : [],
    );
    const nudge =
      overdueNudge(candidates, prefs.nudgeWindow.days) ??
      generalNudge(stock, candidates, prefs, now);
    if (nudge) alerts.push(nudge);
  }
  return alerts;
}
