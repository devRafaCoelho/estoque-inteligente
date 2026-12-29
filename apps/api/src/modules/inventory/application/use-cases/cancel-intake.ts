import type { Intake } from '../../domain/intake.js';
import type { InventoryScope } from '../../domain/scope.js';
import { found } from '../intake-drafts.js';
import type { Clock } from '../ports/clock.js';
import type { IntakeRepository } from '../ports/intake-repository.js';
import type { UnitOfWork } from '../ports/unit-of-work.js';

export class CancelIntake {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly intakes: IntakeRepository,
    private readonly clock: Clock,
  ) {}

  execute(scope: InventoryScope, id: string): Promise<Intake> {
    return this.uow.run(async () => {
      const intake = found(await this.intakes.lock(scope.userId, id));
      intake.cancel(this.clock.now());
      return this.intakes.save(intake);
    });
  }
}
