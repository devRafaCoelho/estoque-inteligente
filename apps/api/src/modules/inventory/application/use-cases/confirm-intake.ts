import { LinkedProductNotFoundError } from '../../domain/errors.js';
import { purchaseOf } from '../../domain/events.js';
import {
  wasCorrected,
  type Intake,
  type IntakeItem,
  type IntakeRevision,
  type IntakeSource,
} from '../../domain/intake.js';
import type { InventoryScope } from '../../domain/scope.js';
import {
  viewsInOrder,
  type ConfirmationOptions,
  type Confirmer,
} from '../confirmation.js';
import { found } from '../intake-drafts.js';
import type { Clock } from '../ports/clock.js';
import type { EventPublisher } from '../ports/event-publisher.js';
import type { Guarded } from '../ports/idempotency-guard.js';
import type { IntakeRepository } from '../ports/intake-repository.js';
import type { InventoryLogger } from '../ports/inventory-logger.js';
import type {
  IntakeProductDetails,
  ProductCatalog,
  ProductView,
} from '../ports/product-catalog.js';
import { linkedIds } from '../stock-out-drafts.js';
import type { ApplyStockChanges } from './apply-stock-changes.js';

const NOTES: Record<IntakeSource, string> = {
  natural_language: 'Entrada por texto',
  receipt_photo: 'Entrada por foto',
  nf_qr: 'Entrada por nota fiscal',
  manual: 'Entrada manual',
  chat: 'Entrada pelo assistente',
};

export interface IntakeConfirmationInput extends IntakeRevision {
  purchasedAt?: Date | null;
}

/** Gasto que será criado a partir do evento publicado (ADR-0028). */
export interface ReservedPurchase {
  readonly id: string;
  readonly totalAmount: number;
  readonly storeName: string | null;
  readonly purchasedAt: Date;
}

export interface ConfirmedIntake {
  readonly intake: Intake;
  readonly products: ProductView[];
  readonly purchase: ReservedPurchase | null;
}

const detailsOf = (item: IntakeItem): IntakeProductDetails => ({
  unit: item.quantity.unit,
  category: item.category || 'other',
  unitPrice: item.unitPrice?.amount ?? null,
});

export class ConfirmIntake {
  constructor(
    private readonly confirmer: Confirmer,
    private readonly intakes: IntakeRepository,
    private readonly apply: ApplyStockChanges,
    private readonly catalog: ProductCatalog,
    private readonly events: EventPublisher,
    private readonly clock: Clock,
    private readonly logger: InventoryLogger,
  ) {}

  execute<T extends object>(
    scope: InventoryScope,
    id: string,
    input: IntakeConfirmationInput,
    options: ConfirmationOptions<ConfirmedIntake, T>,
  ): Promise<Guarded<T>> {
    return this.confirmer.run(
      scope,
      options,
      () => this.confirm(scope, id, input),
      ({ intake, products, purchase, corrected }) =>
        this.logger.intakeConfirmed({
          intakeId: intake.id,
          userId: scope.userId,
          itemCount: products.length,
          purchaseId: purchase?.id ?? null,
          source: intake.snapshot().source,
          corrected,
        }),
    );
  }

  private async confirm(
    scope: InventoryScope,
    id: string,
    { items, storeName, purchasedAt }: IntakeConfirmationInput,
  ): Promise<ConfirmedIntake & { corrected: boolean }> {
    const intake = found(await this.intakes.lock(scope.userId, id));
    intake.assertDraft('confirm');
    const now = this.clock.now();
    const drafted = intake.items;
    const included = intake.review(
      { storeName, items: await this.sanitize(scope, intake, items) },
      now,
    );
    const { source } = intake.snapshot();
    const corrected = source !== 'manual' && wasCorrected(drafted, included);

    // Ordem dos locks: rascunho, nomes do catálogo e então produtos.
    const resolved = await this.catalog.prepareIntake(
      scope,
      included.map((item) => ({
        ...detailsOf(item),
        productId: item.productId,
        name: item.name,
      })),
    );
    const missing = included.find((item, i) => item.productId && !resolved[i]);
    if (missing) throw new LinkedProductNotFoundError(missing.name);
    const applied = included.map((item, index) => {
      const productId = resolved[index];
      if (!productId) throw new LinkedProductNotFoundError(item.name);
      return { item, productId };
    });
    const ids = applied.map((a) => a.productId);

    const event = intake.confirm({
      now,
      householdId: scope.householdId,
      purchasedAt,
      resolvedProductIds: ids,
    });
    const purchase = purchaseOf(event);
    const saved = await this.intakes.save(intake);
    await this.apply.execute(
      scope,
      applied.map(({ item, productId }) => ({
        kind: 'increase',
        productId,
        quantity: item.quantity,
      })),
      {
        origin: 'intake',
        note: NOTES[saved.snapshot().source],
        intakeId: saved.id,
      },
    );
    await this.catalog.applyIntakeDetails(
      scope,
      applied.map(({ item, productId }) => ({
        ...detailsOf(item),
        productId,
      })),
    );
    const purchaseId = await this.events.intakeConfirmed(event);
    return {
      intake: saved,
      corrected,
      purchase:
        purchase && purchaseId
          ? {
              id: purchaseId,
              totalAmount: purchase.total.amount,
              storeName: purchase.storeName,
              purchasedAt: purchase.purchasedAt,
            }
          : null,
      products: await viewsInOrder(this.catalog, scope, ids),
    };
  }

  /** Descarta ids de item alheios e vínculos desconhecidos em itens excluídos. */
  private async sanitize(
    scope: InventoryScope,
    intake: Intake,
    items: IntakeRevision['items'],
  ): Promise<IntakeRevision['items']> {
    const own = new Set(intake.items.map((item) => item.id));
    const allowed = new Set(linkedIds(intake.items));
    const unknown = linkedIds(items.filter((i) => i.excluded)).filter(
      (id) => !allowed.has(id),
    );
    if (unknown.length) {
      for (const p of await this.catalog.findMany(scope, unknown)) {
        allowed.add(p.id);
      }
    }
    return items.map((item) => {
      const productId = item.productId?.toLowerCase() ?? null;
      return {
        ...item,
        id: item.id && own.has(item.id) ? item.id : null,
        productId:
          item.excluded && productId && !allowed.has(productId)
            ? null
            : productId,
      };
    });
  }
}
