import type { ChatPayload, ChatReply } from './chat.js';
import type { ListItem, MonthSpend, Tip } from './context.js';
import type { ToolName } from './intent.js';
import { brl, itemCount, pendingCount, signedPercent } from './text.js';

const LOW_CONFIDENCE = 0.7;
const CARD_ITEMS = 8;

export interface DraftItem {
  readonly name: string;
  readonly quantity: number;
  readonly unit: string;
  readonly confidence: number | null;
}

export interface Draft {
  readonly id: string;
  readonly status: string;
  readonly source: string;
  readonly items: readonly DraftItem[];
}

export interface ListPreview {
  readonly suggestions: readonly ListItem[];
  readonly pendingCount: number;
  readonly pendingNames: readonly string[];
}

export const toolError = (
  tool: string,
  error: string,
  content: string,
  extra: ChatPayload = {},
): ChatReply => ({
  content,
  payload: { type: 'answer', tool, error, ...extra },
});

export const answer = (content: string): ChatReply => ({
  content,
  payload: { type: 'answer', tool: 'answer' },
});

const cardItem = ({ name, quantity, unit }: DraftItem) => ({
  name,
  quantity,
  unit,
});

function describeItems(items: readonly DraftItem[]): string {
  const names = items
    .slice(0, 5)
    .map((i) => `${i.quantity} ${i.unit || 'un'} ${i.name}`)
    .join(', ');
  const extra =
    items.length > 5 ? ` e mais ${itemCount(items.length - 5)}` : '';
  return `${itemCount(items.length)}: ${names}${extra}`;
}

export function stockOutProposal(draft: Draft): ChatReply {
  const { items } = draft;
  return {
    content: items.length
      ? `Montei um rascunho de baixa com ${describeItems(items)}. Revise antes de confirmar.`
      : 'Criei um rascunho de baixa, mas não há itens para revisar.',
    payload: {
      type: 'stock_out_draft',
      tool: 'propose_stock_out' satisfies ToolName,
      stockOutId: draft.id,
      path: `/baixa/${draft.id}/preview`,
      requiresReview: true,
      itemCount: items.length,
      items: items.slice(0, CARD_ITEMS).map(cardItem),
    },
  };
}

export function intakeProposal(draft: Draft): ChatReply {
  const items = draft.items.map((i) => ({
    ...cardItem(i),
    confidence: i.confidence,
    lowConfidence: i.confidence !== null && i.confidence < LOW_CONFIDENCE,
  }));
  const low = items.filter((i) => i.lowConfidence).length;
  let content = 'Criei um rascunho de compra, mas não há itens para revisar.';
  if (items.length) {
    const review = low
      ? `Há ${itemCount(low)} com baixa confiança — revise no preview antes de confirmar (o estoque só muda depois).`
      : 'Revise no preview — o estoque só muda depois que você confirmar.';
    content = `Montei um rascunho de compra com ${describeItems(draft.items)}. ${review}`;
  }
  return {
    content,
    payload: {
      type: 'intake_draft',
      tool: 'propose_intake' satisfies ToolName,
      intakeId: draft.id,
      path: `/entrada/${draft.id}/preview`,
      cta: 'review_intake',
      requiresReview: true,
      status: draft.status,
      source: draft.source,
      itemCount: items.length,
      hasLowConfidenceItems: low > 0,
      lowConfidenceCount: low,
      items: items.slice(0, CARD_ITEMS),
    },
  };
}

export function listProposal(preview: ListPreview): ChatReply {
  const { suggestions } = preview;
  const shown = suggestions.slice(0, CARD_ITEMS);
  const names = shown.map((i) => i.name);
  let content =
    'Pelas regras do estoque, não há sugestões novas para a lista no momento.';
  if (suggestions.length) {
    const more = suggestions.length > CARD_ITEMS ? '…' : '';
    content = `Sugeri ${itemCount(suggestions.length)} para a lista: ${names.join(', ')}${more}. Salve para aplicar — nada foi gravado ainda.`;
  } else if (preview.pendingCount > 0) {
    content = `Não há itens novos pelas regras agora. Sua lista já tem ${pendingCount(preview.pendingCount)}: ${preview.pendingNames.join(', ') || '—'}.`;
  }
  return {
    content,
    payload: {
      type: 'shopping_list_proposal',
      tool: 'propose_shopping_list' satisfies ToolName,
      path: '/lista-compras',
      requiresSave: suggestions.length > 0,
      mode: 'rules',
      itemCount: suggestions.length,
      pendingCount: preview.pendingCount,
      items: shown.map(({ name, quantity, unit }) => ({
        name,
        quantity,
        unit,
      })),
      itemNames: names,
    },
  };
}

export function financeTip(month: MonthSpend, tips: readonly Tip[]): ChatReply {
  let content = `Neste mês você gastou ${brl(month.total)} (${month.count} compra(s)).`;
  if (month.previousTotal > 0) {
    content += ` Mês anterior: ${brl(month.previousTotal)} (${signedPercent(month.deltaPercent)}).`;
  }
  if (month.projectedTotal > 0) {
    content += ` Projeção: ${brl(month.projectedTotal)}.`;
  }
  const tip = tips.find((t) => t.source === 'consumption') ?? tips[0];
  if (tip) content += ` ${tip.message}`;
  return {
    content,
    payload: {
      type: 'finance_tip',
      tool: 'finance_tip' satisfies ToolName,
      path: '/financeiro',
      requiresReview: false,
      month: { ...month },
      tips: tips.map(({ id, severity, message, source, category }) => ({
        id,
        severity,
        message,
        source,
        category,
      })),
    },
  };
}
