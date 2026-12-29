import type { InventoryScope } from '../../domain/scope.js';
import type { Clock } from '../ports/clock.js';
import type { IntakeRepository } from '../ports/intake-repository.js';

export class ClearIntakeDrafts {
  constructor(
    private readonly intakes: IntakeRepository,
    private readonly clock: Clock,
  ) {}

  execute(scope: InventoryScope): Promise<number> {
    return this.intakes.cancelDrafts(scope.userId, this.clock.now());
  }
}
