import type { Intake, IntakeRevision } from '../../domain/intake.js';
import type { InventoryScope } from '../../domain/scope.js';
import { assertProductsInScope, found } from '../intake-drafts.js';
import type { Clock } from '../ports/clock.js';
import type { IntakeRepository } from '../ports/intake-repository.js';
import type { ProductCatalog } from '../ports/product-catalog.js';
import type { UnitOfWork } from '../ports/unit-of-work.js';

export class UpdateIntake {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly intakes: IntakeRepository,
    private readonly catalog: ProductCatalog,
    private readonly clock: Clock,
  ) {}

  execute(
    scope: InventoryScope,
    id: string,
    { items, storeName }: IntakeRevision,
  ): Promise<Intake> {
    return this.uow.run(async () => {
      const intake = found(await this.intakes.lock(scope.userId, id));
      intake.assertDraft('edit');
      await assertProductsInScope(this.catalog, scope, items);
      const own = new Set(intake.items.map((item) => item.id));
      intake.edit(
        {
          // Como no legado, a ausência da loja a remove.
          storeName: storeName ?? null,
          items: items.map((item) => ({
            ...item,
            id: item.id && own.has(item.id) ? item.id : null,
          })),
        },
        this.clock.now(),
      );
      return this.intakes.save(intake);
    });
  }
}
