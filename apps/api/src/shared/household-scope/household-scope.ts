import { Prisma } from '../../generated/prisma/client.js';

/** Escopo de acesso aos dados: individual (`householdId` nulo) ou de casa. */
export interface HouseholdScope {
  readonly userId: string;
  readonly householdId: string | null;
}

export const householdScope = (
  userId: string,
  householdId: string | null,
): HouseholdScope => Object.freeze({ userId, householdId });

export type ScopeWhere =
  { householdId: string } | { userId: string; householdId: null };

/** Filtro do Prisma. Também serve para gravar um registro no escopo. */
export function scopeWhere(scope: HouseholdScope): ScopeWhere {
  return scope.householdId
    ? { householdId: scope.householdId }
    : { userId: scope.userId, householdId: null };
}

/** Mesmo filtro, parametrizado, para consultas com `$queryRaw`. */
export function scopeSql(scope: HouseholdScope, alias?: string): Prisma.Sql {
  if (alias !== undefined && !/^[a-z_][a-z0-9_]*$/i.test(alias)) {
    throw new Error('Apelido de tabela inválido.');
  }
  const column = (name: string) =>
    Prisma.raw(alias ? `${alias}.${name}` : name);
  return scope.householdId
    ? Prisma.sql`(${column('household_id')} = ${scope.householdId}::uuid)`
    : Prisma.sql`(${column('user_id')} = ${scope.userId}::uuid AND ${column('household_id')} IS NULL)`;
}
