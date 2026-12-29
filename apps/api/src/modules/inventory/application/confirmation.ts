import { StockProductNotFoundError } from '../domain/errors.js';
import type { InventoryScope } from '../domain/scope.js';
import type {
  Guarded,
  IdempotencyClaim,
  IdempotencyGuard,
} from './ports/idempotency-guard.js';
import type { InventoryLogger } from './ports/inventory-logger.js';
import type { ProductCatalog, ProductView } from './ports/product-catalog.js';
import type { StockAlerts } from './ports/stock-alerts.js';
import type { UnitOfWork } from './ports/unit-of-work.js';
import { refreshAlerts } from './quick-stock-out.js';

/** Como quem chama quer receber e, havendo chave, repetir a resposta. */
export interface ConfirmationOptions<R, T> {
  claim?: IdempotencyClaim;
  respond: (result: R) => T;
}

/** Uma representação por ocorrência, com o estado final do produto. */
export async function viewsInOrder(
  catalog: ProductCatalog,
  scope: InventoryScope,
  ids: readonly string[],
): Promise<ProductView[]> {
  const views = new Map(
    (await catalog.views(scope, [...new Set(ids)])).map((v) => [v.id, v]),
  );
  return ids.map((id) => {
    const view = views.get(id);
    if (!view) throw new StockProductNotFoundError(id);
    return view;
  });
}

/** Envolve uma confirmação em transação, idempotência e alertas. */
export class Confirmer {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly guard: IdempotencyGuard,
    private readonly alerts: StockAlerts,
    private readonly logger: InventoryLogger,
  ) {}

  async run<R, T extends object>(
    scope: InventoryScope,
    { claim, respond }: ConfirmationOptions<R, T>,
    confirm: () => Promise<R>,
    log: (result: R) => void,
  ): Promise<Guarded<T>> {
    let fresh: { result: R } | undefined;
    const work = async () => {
      const result = await confirm();
      fresh = { result };
      return respond(result);
    };
    const outcome = claim
      ? await this.guard.once(scope.userId, claim, work)
      : { body: await this.uow.run(work), replayed: false };
    if (fresh && !outcome.replayed) {
      log(fresh.result);
      refreshAlerts(this.alerts, this.logger, scope.userId);
    }
    return outcome;
  }
}
