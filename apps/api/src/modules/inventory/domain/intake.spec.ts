import { describe, expect, it } from 'vitest';
import {
  EmptyConfirmationError,
  IntakeNotDraftError,
  InvalidItemCountError,
  InvalidQuantityError,
} from './errors.js';
import { Intake, type IntakeItemInput } from './intake.js';
import { Money } from './money.js';
import { Quantity } from './quantity.js';

const now = new Date('2026-12-29T12:00:00Z');
const later = new Date('2026-12-29T13:00:00Z');
const item = (extra: Partial<IntakeItemInput> = {}): IntakeItemInput => ({
  name: 'Arroz',
  quantity: Quantity.of(2, 'kg'),
  ...extra,
});
const draft = (items = [item()]) =>
  Intake.draft({
    userId: 'u1',
    source: 'manual',
    storeName: 'Mercado',
    items,
    now,
  });
const confirmation = { now: later, householdId: 'h1' };

describe('Intake', () => {
  it('accepts from 1 to 200 items in a draft [CA-17]', () => {
    const many = (n: number) => Array.from({ length: n }, () => item());
    expect(draft(many(200)).items).toHaveLength(200);
    expect(() => draft(many(201))).toThrow(InvalidItemCountError);
    expect(() => draft([])).toThrow(InvalidItemCountError);
    expect(() => draft().edit({ items: many(201) }, later)).toThrow(
      InvalidItemCountError,
    );
  });

  it('starts as a draft with generated ids', () => {
    const intake = draft();

    expect(intake.status).toBe('draft');
    expect(intake.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(intake.items[0]).toMatchObject({
      productId: null,
      category: 'other',
      unitPrice: null,
      excluded: false,
      sortOrder: 0,
    });
  });

  it('edits store and items of a draft', () => {
    const intake = draft();

    intake.edit(
      {
        storeName: 'Feira',
        items: [item({ name: 'Feijão', productId: 'p1' })],
      },
      later,
    );

    expect(intake.storeName).toBe('Feira');
    expect(intake.items[0]).toMatchObject({
      name: 'Feijão',
      matchedExisting: true,
    });
    expect(intake.snapshot().updatedAt).toEqual(later);
  });

  it('rejects items with zero quantity [CA-01]', () => {
    expect(() => draft([item({ quantity: Quantity.zero('kg') })])).toThrow(
      InvalidQuantityError,
    );
  });

  it.each([
    ['confirmed', (i: Intake) => void i.confirm(confirmation)],
    ['cancelled', (i: Intake) => i.cancel(later)],
  ])('refuses any change once %s [CA-03]', (status, close) => {
    const intake = draft();
    close(intake);

    expect(() => intake.edit({ items: [item()] }, later)).toThrow(
      IntakeNotDraftError,
    );
    expect(() => intake.confirm(confirmation)).toThrow(IntakeNotDraftError);
    expect(() => intake.cancel(later)).toThrow(IntakeNotDraftError);
    expect(intake.status).toBe(status);
  });

  it('rejects confirming without included items [CA-04]', () => {
    const intake = draft([item({ excluded: true })]);

    expect(() => intake.confirm(confirmation)).toThrow(EmptyConfirmationError);
    expect(intake.status).toBe('draft');
  });

  it('confirms the reviewed items and returns the event [CA-04]', () => {
    const intake = draft();

    const event = intake.confirm({
      ...confirmation,
      items: [
        item({ name: 'Sal', excluded: true }),
        item({ category: 'grocery', unitPrice: Money.of(6.5) }),
      ],
      resolvedProductIds: ['p9'],
    });

    expect(intake.status).toBe('confirmed');
    expect(intake.snapshot().confirmedAt).toEqual(later);
    expect(event).toMatchObject({
      type: 'IntakeConfirmed',
      intakeId: intake.id,
      userId: 'u1',
      householdId: 'h1',
      storeName: 'Mercado',
      purchasedAt: later,
    });
    expect(event.items).toHaveLength(1);
    expect(event.items[0]).toMatchObject({
      productId: 'p9',
      name: 'Arroz',
      category: 'grocery',
    });
    expect(event.items[0]?.total?.amount).toBe(13);
  });

  it('restores a stored intake', () => {
    const intake = draft();
    intake.cancel(later);

    const restored = Intake.restore(intake.snapshot());

    expect(restored.snapshot()).toEqual(intake.snapshot());
    expect(() => restored.cancel(later)).toThrow(
      'Só é possível cancelar entradas em rascunho',
    );
  });
});
