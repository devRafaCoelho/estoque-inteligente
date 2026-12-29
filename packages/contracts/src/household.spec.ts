import { describe, expect, it } from 'vitest';
import {
  AccountDeleteResponseSchema,
  HouseholdCreateRequestSchema,
  HouseholdInviteAcceptRequestSchema,
  HouseholdInviteCreateRequestSchema,
  HouseholdInviteSchema,
  HouseholdUpdateRequestSchema,
  MyHouseholdResponseSchema,
} from './index.js';

describe('household contracts', () => {
  it.each([HouseholdCreateRequestSchema, HouseholdUpdateRequestSchema])(
    'trims the household name and enforces its limits',
    (schema) => {
      expect(schema.parse({ name: '  Casa  ' })).toEqual({ name: 'Casa' });
      expect(schema.safeParse({ name: ' a ' }).success).toBe(false);
      expect(schema.safeParse({ name: 'a'.repeat(121) }).success).toBe(false);
    },
  );

  it('validates invite inputs', () => {
    expect(
      HouseholdInviteCreateRequestSchema.parse({ email: ' a@example.com ' }),
    ).toEqual({ email: 'a@example.com' });
    expect(
      HouseholdInviteCreateRequestSchema.safeParse({ email: 'nope' }).success,
    ).toBe(false);
    expect(
      HouseholdInviteAcceptRequestSchema.safeParse({ token: 'short' }).success,
    ).toBe(false);
    expect(
      HouseholdInviteAcceptRequestSchema.parse({ token: 'a'.repeat(64) }),
    ).toEqual({ token: 'a'.repeat(64) });
  });

  it('drops the token hash from an invite [CA-06]', () => {
    const invite = {
      id: 'i',
      householdId: 'h',
      email: 'a@example.com',
      role: 'member',
      expiresAt: '2026-01-01T00:00:00.000Z',
      createdAt: '2026-01-01T00:00:00.000Z',
    };

    expect(
      HouseholdInviteSchema.parse({ ...invite, tokenHash: 'secret' }),
    ).toEqual(invite);
  });

  it('accepts the absence of a household [CA-03]', () => {
    const none = { household: null, membership: null };
    expect(MyHouseholdResponseSchema.parse(none)).toEqual(none);
  });

  it('confirms account deletion [CA-14]', () => {
    expect(AccountDeleteResponseSchema.parse({ deleted: true })).toEqual({
      deleted: true,
    });
  });
});
