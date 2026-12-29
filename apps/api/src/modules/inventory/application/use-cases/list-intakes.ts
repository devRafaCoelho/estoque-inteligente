import type { DraftStatus } from '../../domain/draft-status.js';
import { InvalidDraftStatusError } from '../../domain/errors.js';
import type { InventoryScope } from '../../domain/scope.js';
import type {
  IntakePage,
  IntakeRepository,
} from '../ports/intake-repository.js';

const STATUSES: readonly DraftStatus[] = ['draft', 'confirmed', 'cancelled'];

export class ListIntakes {
  constructor(private readonly intakes: IntakeRepository) {}

  async execute(
    scope: InventoryScope,
    query: { status?: string; limit: number; cursor?: string },
  ): Promise<IntakePage> {
    const status = STATUSES.find((s) => s === (query.status || 'draft'));
    if (!status) throw new InvalidDraftStatusError();
    return this.intakes.list(scope.userId, { ...query, status });
  }
}
