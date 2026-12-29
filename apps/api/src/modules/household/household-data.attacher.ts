/** Transfere para a casa os dados individuais de outro contexto (ADR-0022). */
export interface HouseholdDataAttacher {
  attachSoloData(userId: string, householdId: string): Promise<void>;
}

/** Lista com uma implementação por contexto. */
export const HOUSEHOLD_DATA_ATTACHERS = Symbol('HOUSEHOLD_DATA_ATTACHERS');
