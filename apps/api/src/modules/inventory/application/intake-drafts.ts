import {
  IntakeNotFoundError,
  StockProductNotFoundError,
} from '../domain/errors.js';
import type { Intake, IntakeItemInput } from '../domain/intake.js';
import type { InventoryScope } from '../domain/scope.js';
import type { InventoryLogger } from './ports/inventory-logger.js';
import type { ProductCatalog } from './ports/product-catalog.js';

export function found(intake: Intake | null): Intake {
  if (!intake) throw new IntakeNotFoundError();
  return intake;
}

/** Recusa, numa única consulta, itens ligados a produtos fora do escopo. */
export async function assertProductsInScope(
  catalog: ProductCatalog,
  scope: InventoryScope,
  items: readonly IntakeItemInput[],
): Promise<void> {
  const ids = [
    ...new Set(items.flatMap((i) => (i.productId ? [i.productId] : []))),
  ];
  if (!ids.length) return;
  const known = new Set(
    (await catalog.findMany(scope, ids)).map((p) => p.id.toLowerCase()),
  );
  const missing = ids.find((id) => !known.has(id.toLowerCase()));
  if (missing) throw new StockProductNotFoundError(missing);
}

export function logDrafted(logger: InventoryLogger, intake: Intake): void {
  const { source, rawPayload, items } = intake.snapshot();
  logger.intakeDrafted({
    source,
    parser: typeof rawPayload.parser === 'string' ? rawPayload.parser : source,
    itemCount: items.length,
    matchedCount: items.filter((i) => i.productId).length,
  });
}
