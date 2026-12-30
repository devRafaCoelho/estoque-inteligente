import { describe, expect, it } from 'vitest';
import {
  CHAT_PROPOSAL_CARD_COPY,
  isIntakeProposalPayload,
  isProposalPayload,
  proposalCardBody,
  proposalCardTitle,
  proposalCtaLabel,
  proposalItems,
  proposalRequiresListSave,
  resolveProposalNavigatePath,
} from './components/ChatProposalCard/chatProposalCardCopy';

describe('chat proposal card', () => {
  it('describes an intake proposal [CA-05]', () => {
    const payload = {
      type: 'intake_draft',
      tool: 'propose_intake',
      intakeId: 'abc-123',
      path: '/entrada/abc-123/preview',
      cta: 'review_intake',
      requiresReview: true,
      itemCount: 2,
      items: [
        { name: 'Arroz', quantity: 2, unit: 'kg' },
        { name: 'Leite', quantity: 1, unit: 'l' },
      ],
    };

    expect(isIntakeProposalPayload(payload)).toBe(true);
    expect(isProposalPayload(payload)).toBe(true);
    expect(proposalCardTitle(payload)).toBe('Proposta de entrada');
    expect(proposalCtaLabel(payload)).toBe('Revisar entrada');
    expect(proposalCtaLabel(payload)).toBe(CHAT_PROPOSAL_CARD_COPY.ctaIntake);
    expect(resolveProposalNavigatePath(payload)).toBe(
      '/entrada/abc-123/preview',
    );
  });

  it('recognizes an intake tool without an explicit type [CA-05]', () => {
    const payload = {
      tool: 'propose_intake',
      intakeId: 'xyz',
      cta: 'review_intake',
    };
    expect(isProposalPayload(payload)).toBe(true);
    expect(proposalCtaLabel(payload)).toBe('Revisar entrada');
    expect(resolveProposalNavigatePath(payload)).toBe('/entrada/xyz/preview');
  });

  it('sends intake proposals to the preview, never to confirm [CA-05]', () => {
    const path = resolveProposalNavigatePath({
      type: 'intake_draft',
      intakeId: 'id-1',
    });
    expect(path).toMatch(/\/entrada\/id-1\/preview$/);
    expect(path).not.toMatch(/confirm/);
  });

  it('resolves stock-out and shopping list paths [CA-05]', () => {
    expect(
      resolveProposalNavigatePath({
        type: 'stock_out_draft',
        stockOutId: 's1',
        path: '/baixa/s1/preview',
      }),
    ).toBe('/baixa/s1/preview');
    expect(
      resolveProposalNavigatePath(
        { type: 'shopping_list_proposal' },
        { shoppingList: '/lista-compras' },
      ),
    ).toBe('/lista-compras');
  });

  it('reads the fields sent by the API [CA-05]', () => {
    const intake = {
      type: 'intake_draft',
      itemCount: 2,
      hasLowConfidenceItems: true,
      lowConfidenceCount: 1,
      items: [
        {
          name: 'Arroz',
          quantity: 2,
          unit: 'kg',
          confidence: 0.5,
          lowConfidence: true,
        },
        {
          name: 'Leite',
          quantity: 1,
          unit: 'l',
          confidence: null,
          lowConfidence: false,
        },
      ],
    };
    expect(proposalCardBody(intake)).toBe(
      CHAT_PROPOSAL_CARD_COPY.intakeBodyLowConfidence(2, 1),
    );
    expect(proposalItems(intake).map(CHAT_PROPOSAL_CARD_COPY.itemLine)).toEqual(
      ['2 kg Arroz (revisar)', '1 l Leite'],
    );

    const list = {
      type: 'shopping_list_proposal',
      requiresSave: true,
      itemCount: 1,
      items: [{ name: 'Café', quantity: null, unit: 'un' }],
      itemNames: ['Café'],
    };
    expect(proposalRequiresListSave(list)).toBe(true);
    expect(proposalCardBody(list)).toBe(
      CHAT_PROPOSAL_CARD_COPY.shoppingListBodySave(1),
    );
    expect(proposalItems(list).map(CHAT_PROPOSAL_CARD_COPY.itemLine)).toEqual([
      'un Café',
    ]);

    const finance = {
      type: 'finance_tip',
      tips: [{ id: 't1', message: 'Gaste menos', source: null }],
    };
    expect(proposalItems(finance)).toEqual([{ name: 'Gaste menos' }]);
  });

  it('ignores missing or malformed payload fields [CA-05]', () => {
    expect(isProposalPayload(null)).toBe(false);
    expect(resolveProposalNavigatePath(null)).toBeNull();
    const payload = { type: 'stock_out_draft', items: 'x', path: 42 };
    expect(proposalItems(payload)).toEqual([]);
    expect(proposalCardBody(payload)).toBe(
      CHAT_PROPOSAL_CARD_COPY.stockOutBody(0),
    );
    expect(resolveProposalNavigatePath(payload)).toBeNull();
  });
});
