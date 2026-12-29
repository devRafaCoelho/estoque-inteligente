import type { DraftStatus } from '../../domain/draft-status.js';
import type { Intake, IntakeSource } from '../../domain/intake.js';

export interface IntakeSummary {
  id: string;
  source: IntakeSource;
  status: DraftStatus;
  rawInput: string | null;
  storeName: string | null;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IntakePage {
  intakes: IntakeSummary[];
  nextCursor: string | null;
}

/** Toda consulta é restrita às entradas da própria pessoa. */
export interface IntakeRepository {
  create(intake: Intake): Promise<void>;
  find(userId: string, id: string): Promise<Intake | null>;
  /** Busca e trava a entrada até o fim da unidade de trabalho. */
  lock(userId: string, id: string): Promise<Intake | null>;
  /**
   * Grava estado e itens e devolve o que ficou gravado.
   * Recusa se o registro gravado já não for rascunho.
   */
  save(intake: Intake): Promise<Intake>;
  cancelDrafts(userId: string, now: Date): Promise<number>;
  /** Mais recentes primeiro. Recusa um cursor inválido. */
  list(
    userId: string,
    query: { status: DraftStatus; limit: number; cursor?: string },
  ): Promise<IntakePage>;
}
export const INTAKE_REPOSITORY = Symbol('INTAKE_REPOSITORY');
