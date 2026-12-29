import { LinkedProductNotFoundError } from '../../domain/errors.js';
import { purchaseOf, type IntakePurchase } from '../../domain/events.js';
import type {
  Intake,
  IntakeItem,
  IntakeRevision,
  IntakeSource,
} from '../../domain/intake.js';
import type { InventoryScope } from '../../domain/scope.js';
import {
  viewsInOrder,
  type ConfirmationOptions,
  type Confirmer,
} from '../confirmation.js';
import { found } from '../intake-drafts.js';
import type { Clock } from '../ports/clock.js';
import type { Guarded } from '../ports/idempotency-guard.js';
import type { IntakeRepository } from '../ports/intake-repository.js';
import type { InventoryLogger } from '../ports/inventory-logger.js';
import type {
  IntakeProductDetails,
  ProductCatalog,
  ProductView,
} from '../ports/product-catalog.js';
import type {
  PurchaseRecorder,
  PurchaseToRecord,
  RecordedPurchase,
} from '../ports/purchase-recorder.js';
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

export interface ConfirmedIntake {
  readonly intake: Intake;
  readonly products: ProductView[];
  readonly purchase: RecordedPurchase | null;
}

const detailsOf = (item: IntakeItem): IntakeProductDetails => ({
  unit: item.quantity.unit,
  category: item.category || 'other',
  unitPrice: item.unitPrice?.amount ?? null,
});

const toRecord = (purchase: IntakePurchase): PurchaseToRecord => ({
  userId: purchase.userId,
  intakeId: purchase.intakeId,
  storeName: purchase.storeName,
  purchasedAt: purchase.purchasedAt,
  total: purchase.total.amount,
  lines: purchase.lines.map((line) => ({
    productId: line.productId,
    name: line.name,
    quantity: line.quantity.value,
    unit: line.quantity.unit,
    unitPrice: line.unitPrice.amount,
    total: line.total.amount,
    category: line.category,
  })),
});

export class ConfirmIntake {
  constructor(
    private readonly confirmer: Confirmer,
    private readonly intakes: IntakeRepository,
    private readonly apply: ApplyStockChanges,
    private readonly catalog: ProductCatalog,
    private readonly purchases: PurchaseRecorder,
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
      ({ intake, products, purchase }) =>
        this.logger.intakeConfirmed({
          intakeId: intake.id,
          userId: scope.userId,
          itemCount: products.length,
          purchaseId: purchase?.id ?? null,
        }),
    );
  }

  private async confirm(
    scope: InventoryScope,
    id: string,
    { items, storeName, purchasedAt }: IntakeConfirmationInput,
  ): Promise<ConfirmedIntake> {
    const intake = found(await this.intakes.lock(scope.userId, id));
    intake.assertDraft('confirm');
    const now = this.clock.now();
    const included = intake.review(
      { storeName, items: await this.sanitize(scope, intake, items) },
      now,
    );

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
    return {
      intake: saved,
      purchase: purchase
        ? await this.purchases.record(toRecord(purchase))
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
