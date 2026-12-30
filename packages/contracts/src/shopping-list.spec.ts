import { describe, expect, it } from 'vitest';
import {
  SharedShoppingItemSchema,
  SharedShoppingItemUpdateRequestSchema,
  ShoppingItemAddRequestSchema,
  ShoppingItemUpdateRequestSchema,
  ShoppingListGenerateRequestSchema,
  ShoppingViewModeRequestSchema,
} from './shopping-list.js';

describe('shopping list contracts', () => {
  it('accepts the bodies sent by the web app [CA-16]', () => {
    expect(ShoppingItemAddRequestSchema.parse({ text: '2kg arroz' })).toEqual({
      text: '2kg arroz',
      priority: 'medium',
    });
    expect(ShoppingListGenerateRequestSchema.parse({})).toEqual({
      mode: 'rules',
    });
    expect(ShoppingViewModeRequestSchema.parse({ viewMode: 'list' })).toEqual({
      viewMode: 'list',
    });
  });

  it('rejects incomplete bodies [CA-16]', () => {
    expect(ShoppingItemAddRequestSchema.safeParse({ unit: 'kg' }).success).toBe(
      false,
    );
    expect(ShoppingItemUpdateRequestSchema.safeParse({}).success).toBe(false);
    expect(
      ShoppingListGenerateRequestSchema.safeParse({ mode: 'ai' }).success,
    ).toBe(false);
  });

  it('strips internal fields from the shared view', () => {
    expect(
      SharedShoppingItemUpdateRequestSchema.parse({ checked: true, name: 'x' }),
    ).toEqual({ checked: true });
    const item = {
      id: 'i',
      name: 'Arroz',
      suggestedQty: 1,
      unit: 'kg',
      priority: 'high',
      checked: false,
    };
    expect(SharedShoppingItemSchema.parse({ ...item, productId: 'p' })).toEqual(
      item,
    );
  });
});
