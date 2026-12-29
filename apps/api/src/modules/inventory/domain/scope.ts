/**
 * Escopo de acesso ao estoque. Tem a mesma forma do `HouseholdScope`,
 * que o domínio não pode importar.
 */
export interface InventoryScope {
  readonly userId: string;
  readonly householdId: string | null;
}

export const inventoryScope = (
  userId: string,
  householdId: string | null,
): InventoryScope => Object.freeze({ userId, householdId });
