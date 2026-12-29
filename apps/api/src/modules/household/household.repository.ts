import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { isUuid } from '../../shared/database/uuid.js';
import type { HouseholdRow } from './household.mapper.js';

@Injectable()
export class HouseholdRepository {
  constructor(private readonly db: TransactionRunner) {}

  create(data: { name: string; ownerUserId: string }): Promise<HouseholdRow> {
    return this.db.client.household.create({ data });
  }

  async findById(id: string): Promise<HouseholdRow | null> {
    if (!isUuid(id)) return null;
    return this.db.client.household.findUnique({ where: { id } });
  }

  findOwnedBy(ownerUserId: string): Promise<HouseholdRow | null> {
    return this.db.client.household.findFirst({
      where: { ownerUserId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async rename(id: string, name: string): Promise<HouseholdRow | null> {
    const [row] = await this.db.client.household.updateManyAndReturn({
      where: { id },
      data: { name, updatedAt: new Date() },
    });
    return row ?? null;
  }

  /** O banco devolve produtos e listas a quem os criou. */
  async delete(id: string): Promise<void> {
    await this.db.client.household.delete({ where: { id } });
  }

  /** Serializa mudanças na mesma casa até o fim da transação. */
  async lock(id: string): Promise<boolean> {
    if (!isUuid(id)) return false;
    const rows = await this.db.client.$queryRaw<
      { id: string }[]
    >`SELECT id FROM households WHERE id = ${id}::uuid FOR UPDATE`;
    return rows.length > 0;
  }

  /**
   * Serializa a entrada da mesma pessoa em casas. Não há linha para travar
   * antes do vínculo existir, então o lock é consultivo. Vem antes de `lock`.
   */
  async lockUser(userId: string): Promise<void> {
    await this.db.client
      .$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`household-user:${userId.toLowerCase()}`}, 0))`;
  }
}
