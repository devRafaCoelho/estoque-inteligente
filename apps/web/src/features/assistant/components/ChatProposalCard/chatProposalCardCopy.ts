import type { ChatMessage } from '@estoque/contracts';
import { z } from 'zod';

export type ChatPayload = ChatMessage['payload'];
type PayloadInput = ChatPayload | null | undefined;

// Tolerante: o payload varia com a ferramenta e campos inesperados são ignorados.
const optionalText = z.string().optional().catch(undefined);
const optionalNumber = z.number().optional().catch(undefined);
const optionalFlag = z.boolean().optional().catch(undefined);
const optionalList = <T extends z.ZodType>(item: T) =>
  z.array(item).optional().catch(undefined);

const ProposalItemSchema = z.object({
  name: z.string().catch(''),
  quantity: optionalNumber,
  unit: optionalText,
  lowConfidence: optionalFlag,
});
export type ProposalItem = z.infer<typeof ProposalItemSchema>;

const ProposalPayloadSchema = z.object({
  type: optionalText,
  tool: optionalText,
  cta: optionalText,
  path: optionalText,
  intakeId: optionalText,
  stockOutId: optionalText,
  itemCount: optionalNumber,
  requiresSave: optionalFlag,
  hasLowConfidenceItems: optionalFlag,
  lowConfidenceCount: optionalNumber,
  items: optionalList(ProposalItemSchema.catch({ name: '' })),
  itemNames: optionalList(z.string().catch('')),
  tips: optionalList(z.object({ message: optionalText }).catch({})),
});
type ProposalPayload = z.infer<typeof ProposalPayloadSchema>;

function readPayload(payload: PayloadInput): ProposalPayload {
  const parsed = ProposalPayloadSchema.safeParse(payload ?? {});
  return parsed.success ? parsed.data : {};
}

const countItems = (payload: ProposalPayload) =>
  payload.itemCount ?? payload.items?.length ?? 0;

export interface ProposalFallbackPaths {
  finance?: string;
  shoppingList?: string;
  intake?: string;
}

export const CHAT_PROPOSAL_CARD_COPY = {
  stockOutTitle: 'Proposta de baixa',
  intakeTitle: 'Proposta de entrada',
  shoppingListTitle: 'Proposta de lista',
  financeTitle: 'Resumo financeiro',
  defaultTitle: 'Proposta',
  stockOutBody: (count: number) =>
    count === 1
      ? '1 item pronto para revisar no preview.'
      : `${count} itens prontos para revisar no preview.`,
  intakeBody: (count: number) =>
    count === 1
      ? '1 item pronto para revisar — o estoque só muda após confirmar.'
      : `${count} itens prontos para revisar — o estoque só muda após confirmar.`,
  intakeBodyLowConfidence: (count: number, lowCount: number) => {
    const draft =
      count === 1 ? '1 item no rascunho' : `${count} itens no rascunho`;
    const low =
      lowCount === 1
        ? '1 com baixa confiança'
        : `${lowCount} com baixa confiança`;
    return `${draft} · ${low} — revise antes de confirmar.`;
  },
  shoppingListBodySave: (count: number) =>
    count === 1
      ? '1 item sugerido. Nada foi gravado ainda.'
      : `${count} itens sugeridos. Nada foi gravado ainda.`,
  shoppingListBodyOpen: 'Não há itens novos; você pode abrir a lista atual.',
  financeBody: 'Consulte o detalhe na tela Financeiro.',
  ctaStockOut: 'Revisar baixa',
  ctaIntake: 'Revisar entrada',
  ctaSaveList: 'Salvar lista',
  ctaOpenList: 'Abrir lista',
  ctaFinance: 'Ver financeiro',
  ctaDefault: 'Abrir',
  itemLine: (item: ProposalItem) => {
    const qty = item.quantity != null ? `${item.quantity} ` : '';
    const unit = item.unit ? `${item.unit} ` : '';
    const base = `${qty}${unit}${item.name}`.trim();
    return item.lowConfidence ? `${base} (revisar)` : base;
  },
};

const isIntake = (payload: ProposalPayload) =>
  payload.type === 'intake_draft' ||
  payload.tool === 'propose_intake' ||
  payload.cta === 'review_intake';

/**
 * Proposta de entrada/compra do chat (F3-2.1 / F3-2.2).
 * Aceita type intake_draft ou tool propose_intake.
 */
export function isIntakeProposalPayload(payload: PayloadInput): boolean {
  if (!payload || typeof payload !== 'object') return false;
  return isIntake(readPayload(payload));
}

export function isProposalPayload(payload: PayloadInput): boolean {
  const proposal = readPayload(payload);
  const { type } = proposal;
  return (
    type === 'stock_out_draft' ||
    type === 'intake_draft' ||
    type === 'shopping_list_proposal' ||
    type === 'shopping_list' ||
    type === 'finance_tip' ||
    isIntake(proposal)
  );
}

/** Indica se o CTA precisa gravar a lista antes de abri-la. */
export function proposalRequiresListSave(payload: PayloadInput): boolean {
  const proposal = readPayload(payload);
  return (
    proposal.type === 'shopping_list_proposal' && Boolean(proposal.requiresSave)
  );
}

export function proposalCardTitle(payload: PayloadInput): string {
  const proposal = readPayload(payload);
  if (isIntake(proposal)) {
    return CHAT_PROPOSAL_CARD_COPY.intakeTitle;
  }
  switch (proposal.type) {
    case 'stock_out_draft':
      return CHAT_PROPOSAL_CARD_COPY.stockOutTitle;
    case 'shopping_list_proposal':
    case 'shopping_list':
      return CHAT_PROPOSAL_CARD_COPY.shoppingListTitle;
    case 'finance_tip':
      return CHAT_PROPOSAL_CARD_COPY.financeTitle;
    default:
      return CHAT_PROPOSAL_CARD_COPY.defaultTitle;
  }
}

export function proposalCardBody(payload: PayloadInput): string {
  const proposal = readPayload(payload);
  const count = countItems(proposal);
  if (isIntake(proposal)) {
    const lowCount = proposal.lowConfidenceCount ?? 0;
    if (proposal.hasLowConfidenceItems && lowCount > 0) {
      return CHAT_PROPOSAL_CARD_COPY.intakeBodyLowConfidence(count, lowCount);
    }
    return CHAT_PROPOSAL_CARD_COPY.intakeBody(count);
  }
  switch (proposal.type) {
    case 'stock_out_draft':
      return CHAT_PROPOSAL_CARD_COPY.stockOutBody(count);
    case 'shopping_list_proposal':
      if (proposal.requiresSave && count) {
        return CHAT_PROPOSAL_CARD_COPY.shoppingListBodySave(count);
      }
      return CHAT_PROPOSAL_CARD_COPY.shoppingListBodyOpen;
    case 'shopping_list':
      return CHAT_PROPOSAL_CARD_COPY.shoppingListBodyOpen;
    case 'finance_tip':
      return CHAT_PROPOSAL_CARD_COPY.financeBody;
    default:
      return '';
  }
}

export function proposalCtaLabel(payload: PayloadInput): string {
  const proposal = readPayload(payload);
  if (isIntake(proposal)) {
    return CHAT_PROPOSAL_CARD_COPY.ctaIntake;
  }
  switch (proposal.type) {
    case 'stock_out_draft':
      return CHAT_PROPOSAL_CARD_COPY.ctaStockOut;
    case 'shopping_list_proposal':
      return proposal.requiresSave
        ? CHAT_PROPOSAL_CARD_COPY.ctaSaveList
        : CHAT_PROPOSAL_CARD_COPY.ctaOpenList;
    case 'shopping_list':
      return CHAT_PROPOSAL_CARD_COPY.ctaOpenList;
    case 'finance_tip':
      return CHAT_PROPOSAL_CARD_COPY.ctaFinance;
    default:
      return CHAT_PROPOSAL_CARD_COPY.ctaDefault;
  }
}

/** Destino do CTA — entrada sempre vai ao preview (nunca confirma estoque no chat). */
export function resolveProposalNavigatePath(
  payload: PayloadInput,
  fallbackPaths: ProposalFallbackPaths = {},
): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const proposal = readPayload(payload);

  if (isIntake(proposal)) {
    if (proposal.intakeId) return `/entrada/${proposal.intakeId}/preview`;
    if (proposal.path?.includes('/preview')) {
      return proposal.path;
    }
    return fallbackPaths.intake || '/entrada';
  }

  if (proposal.path) {
    return proposal.path;
  }

  if (proposal.type === 'finance_tip') {
    return fallbackPaths.finance || '/financeiro';
  }
  if (
    proposal.type === 'shopping_list_proposal' ||
    proposal.type === 'shopping_list'
  ) {
    return fallbackPaths.shoppingList || '/lista-compras';
  }
  if (proposal.type === 'stock_out_draft' && proposal.stockOutId) {
    return `/baixa/${proposal.stockOutId}/preview`;
  }

  return null;
}

export function proposalItems(payload: PayloadInput): ProposalItem[] {
  const { items, itemNames, tips, type } = readPayload(payload);
  if (items?.length) {
    return items.slice(0, 6);
  }
  if (itemNames?.length) {
    return itemNames.slice(0, 6).map((name) => ({ name }));
  }
  const tip = tips?.[0]?.message;
  if (type === 'finance_tip' && tip) {
    return [{ name: tip }];
  }
  return [];
}
