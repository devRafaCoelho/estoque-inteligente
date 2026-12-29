import type { InventoryScope } from '../../domain/scope.js';
import { draftStatus } from '../intake-drafts.js';
import type {
  IntakePage,
  IntakeRepository,
} from '../ports/intake-repository.js';

export class ListIntakes {
  constructor(private readonly intakes: IntakeRepository) {}

  async execute(
    scope: InventoryScope,
    query: { status?: string; limit: number; cursor?: string },
  ): Promise<IntakePage> {
    const status = draftStatus(query.status);
    return this.intakes.list(scope.userId, { ...query, status });
  }
}
