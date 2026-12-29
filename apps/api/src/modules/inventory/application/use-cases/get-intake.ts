import type { Intake } from '../../domain/intake.js';
import type { InventoryScope } from '../../domain/scope.js';
import { found } from '../intake-drafts.js';
import type { IntakeRepository } from '../ports/intake-repository.js';

export class GetIntake {
  constructor(private readonly intakes: IntakeRepository) {}

  async execute(scope: InventoryScope, id: string): Promise<Intake> {
    return found(await this.intakes.find(scope.userId, id));
  }
}
