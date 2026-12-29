import { Intake, type IntakeRevision } from '../../domain/intake.js';
import type { InventoryScope } from '../../domain/scope.js';
import { assertProductsInScope, logDrafted } from '../intake-drafts.js';
import type { Clock } from '../ports/clock.js';
import type { IntakeRepository } from '../ports/intake-repository.js';
import type { InventoryLogger } from '../ports/inventory-logger.js';
import type { ProductCatalog } from '../ports/product-catalog.js';
import type { UnitOfWork } from '../ports/unit-of-work.js';

export class CreateManualIntake {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly intakes: IntakeRepository,
    private readonly catalog: ProductCatalog,
    private readonly clock: Clock,
    private readonly logger: InventoryLogger,
  ) {}

  async execute(
    scope: InventoryScope,
    { items, storeName }: IntakeRevision,
  ): Promise<Intake> {
    const intake = Intake.draft({
      userId: scope.userId,
      source: 'manual',
      storeName,
      rawPayload: { parser: 'manual' },
      // Um rascunho novo não reaproveita ids escolhidos pelo cliente.
      items: items.map((item) => ({ ...item, id: null })),
      now: this.clock.now(),
    });
    await this.uow.run(async () => {
      await assertProductsInScope(this.catalog, scope, intake.items);
      await this.intakes.create(intake);
    });
    logDrafted(this.logger, intake);
    return intake;
  }
}
