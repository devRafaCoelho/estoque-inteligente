import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { HouseholdScopeGuard } from './household-scope.guard.js';
import { householdScope, scopeSql, scopeWhere } from './household-scope.js';

const contextFor = (req: object) =>
  ({
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;

describe('HouseholdScope', () => {
  it('filters solo data by user without household [CA-12]', () => {
    const scope = householdScope('u1', null);

    expect(scopeWhere(scope)).toEqual({ userId: 'u1', householdId: null });
    const sql = scopeSql(scope, 'p');
    expect(sql.text).toBe('(p.user_id = $1::uuid AND p.household_id IS NULL)');
    expect(sql.values).toEqual(['u1']);
  });

  it('filters household data by household only [CA-12]', () => {
    const scope = householdScope('u1', 'h1');

    expect(scopeWhere(scope)).toEqual({ householdId: 'h1' });
    const sql = scopeSql(scope);
    expect(sql.text).toBe('(household_id = $1::uuid)');
    expect(sql.values).toEqual(['h1']);
  });

  it('is immutable and rejects unsafe aliases', () => {
    const scope = householdScope('u1', null);

    expect(Object.isFrozen(scope)).toBe(true);
    expect(() => scopeSql(scope, 'p; --')).toThrow();
  });

  it('resolves the scope once per request [CA-12]', async () => {
    const scope = householdScope('u1', 'h1');
    const resolve = vi.fn(async () => scope);
    const guard = new HouseholdScopeGuard({
      resolve,
      memberIds: async () => ['u1'],
      isOwner: async () => true,
    });
    const req = { user: { id: 'u1', email: 'a@example.com' } };

    await guard.canActivate(contextFor(req));
    await guard.canActivate(contextFor(req));

    expect(resolve).toHaveBeenCalledTimes(1);
    expect(req).toMatchObject({ scope });
  });

  it('refuses a request without an authenticated user', async () => {
    const guard = new HouseholdScopeGuard({
      resolve: async (id) => householdScope(id, null),
      memberIds: async () => [],
      isOwner: async () => true,
    });

    await expect(guard.canActivate(contextFor({}))).rejects.toThrow();
  });
});
