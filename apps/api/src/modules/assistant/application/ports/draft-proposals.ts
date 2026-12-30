import type { Draft } from '../../domain/proposals.js';

/** Recusa de negócio, com mensagem própria para o usuário. */
export class ProposalRejected extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ProposalRejected';
  }
}

/** Só cria rascunhos; confirmar é sempre decisão da pessoa. */
export interface DraftProposals {
  intake(userId: string, text: string): Promise<Draft>;
  stockOut(userId: string, text: string): Promise<Draft>;
}
export const DRAFT_PROPOSALS = Symbol('DRAFT_PROPOSALS');
