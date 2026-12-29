import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { isUuid } from '../../shared/database/uuid.js';
import {
  OWNER,
  type HouseholdRow,
  type MemberRow,
} from './household.mapper.js';

@Injectable()
export class MemberRepository {
  constructor(private readonly db: TransactionRunner) {}

  create(data: {
    householdId: string;
    userId: string;
    role: string;
  }): Promise<MemberRow> {
    return this.db.client.householdMember.create({ data });
  }

  async find(householdId: string, userId: string): Promise<MemberRow | null> {
    if (!isUuid(householdId) || !isUuid(userId)) return null;
    return this.db.client.householdMember.findUnique({
      where: { householdId_userId: { householdId, userId } },
    });
  }

  /** Vínculo ativo da pessoa, na mesma ordem usada pelo legado. */
  async findByUser(
    userId: string,
  ): Promise<(MemberRow & { household: HouseholdRow }) | null> {
    if (!isUuid(userId)) return null;
    return this.db.client.householdMember.findFirst({
      where: { userId },
      orderBy: { joinedAt: 'asc' },
      include: { household: true },
    });
  }

  /** Dono primeiro; os demais por ordem de entrada. */
  async list(householdId: string): Promise<MemberRow[]> {
    const rows = await this.db.client.householdMember.findMany({
      where: { householdId },
      orderBy: { joinedAt: 'asc' },
    });
    return [
      ...rows.filter((row) => row.role === OWNER),
      ...rows.filter((row) => row.role !== OWNER),
    ];
  }

  count(householdId: string): Promise<number> {
    return this.db.client.householdMember.count({ where: { householdId } });
  }

  async remove(householdId: string, userId: string): Promise<void> {
    await this.db.client.householdMember.deleteMany({
      where: { householdId, userId },
    });
  }
}
