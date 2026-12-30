import type { DomainErrorRegistry } from '../../../../shared/errors/domain-error.registry.js';
import type { IntakeDraftsFacade } from '../../../inventory/adapters/in/intake-drafts.facade.js';
import {
  ProposalRejected,
  type DraftProposals,
} from '../../application/ports/draft-proposals.js';
import type { Draft } from '../../domain/proposals.js';

export class InventoryDraftProposals implements DraftProposals {
  constructor(
    private readonly drafts: Pick<
      IntakeDraftsFacade,
      'proposeFromChat' | 'proposeStockOutFromChat'
    >,
    private readonly errors: Pick<DomainErrorRegistry, 'resolve'>,
  ) {}

  intake(userId: string, text: string): Promise<Draft> {
    return this.guard(() => this.drafts.proposeFromChat(userId, text));
  }

  stockOut(userId: string, text: string): Promise<Draft> {
    return this.guard(() => this.drafts.proposeStockOutFromChat(userId, text));
  }

  private async guard(create: () => Promise<Draft>): Promise<Draft> {
    try {
      return await create();
    } catch (error) {
      const problem = this.errors.resolve(error);
      if (problem?.detail) {
        throw new ProposalRejected(problem.detail, problem.status);
      }
      throw error;
    }
  }
}
