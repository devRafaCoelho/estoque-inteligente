import type { HouseholdScope } from './household-scope.js';

/** Implementado pelo módulo `household` e ligado na composição da aplicação. */
export interface HouseholdScopeResolver {
  resolve(userId: string): Promise<HouseholdScope>;
  /** Participantes do escopo: a própria pessoa ou os membros da casa. */
  memberIds(scope: HouseholdScope): Promise<string[]>;
  /** Verdadeiro no escopo individual e para o dono da casa. */
  isOwner(scope: HouseholdScope): Promise<boolean>;
}

export const HOUSEHOLD_SCOPE_RESOLVER = Symbol('HOUSEHOLD_SCOPE_RESOLVER');
