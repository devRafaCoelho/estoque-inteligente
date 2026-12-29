import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { isUuid } from '../../shared/database/uuid.js';
import type { InviteRow } from './household.mapper.js';

export interface NewInvite {
  householdId: string;
  email: string;
  invitedByUserId: string;
  tokenHash: string;
  role: string;
  expiresAt: Date;
}

const OPEN = { acceptedAt: null, revokedAt: null };
const valid = () => ({ ...OPEN, expiresAt: { gt: new Date() } });
// Igualdade sem curingas: `mode: 'insensitive'` do Prisma vira ILIKE.
const sameEmail = (email: string) => ({
  in: [email],
  mode: 'insensitive' as const,
});

@Injectable()
export class InviteRepository {
  constructor(private readonly db: TransactionRunner) {}

  create(data: NewInvite): Promise<InviteRow> {
    return this.db.client.householdInvite.create({ data });
  }

  async findById(id: string): Promise<InviteRow | null> {
    if (!isUuid(id)) return null;
    return this.db.client.householdInvite.findUnique({ where: { id } });
  }

  findByHash(tokenHash: string): Promise<InviteRow | null> {
    return this.db.client.householdInvite.findUnique({ where: { tokenHash } });
  }

  /** Convite ainda não aceito nem cancelado, mesmo que vencido. */
  findOpen(householdId: string, email: string): Promise<InviteRow | null> {
    return this.db.client.householdInvite.findFirst({
      where: { householdId, email: sameEmail(email), ...OPEN },
      orderBy: { createdAt: 'desc' },
    });
  }

  listPending(householdId: string): Promise<InviteRow[]> {
    return this.db.client.householdInvite.findMany({
      where: { householdId, ...valid() },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeOpen(householdId: string, email: string): Promise<void> {
    await this.db.client.householdInvite.updateMany({
      where: { householdId, email: sameEmail(email), ...OPEN },
      data: { revokedAt: new Date() },
    });
  }

  /** As transições só acontecem se o convite ainda estiver aberto. */
  async accept(id: string): Promise<boolean> {
    const { count } = await this.db.client.householdInvite.updateMany({
      where: { id, ...valid() },
      data: { acceptedAt: new Date() },
    });
    return count === 1;
  }

  async revoke(id: string): Promise<boolean> {
    const { count } = await this.db.client.householdInvite.updateMany({
      where: { id, ...OPEN },
      data: { revokedAt: new Date() },
    });
    return count === 1;
  }
}
