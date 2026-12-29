import { Injectable } from '@nestjs/common';
import type { PasswordResetToken } from '../../generated/prisma/client.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

export type ResetTokenRow = PasswordResetToken;

const open = () => ({ usedAt: null, expiresAt: { gt: new Date() } });

@Injectable()
export class PasswordResetRepository {
  constructor(private readonly db: TransactionRunner) {}

  async deleteAll(userId: string): Promise<void> {
    await this.db.client.passwordResetToken.deleteMany({ where: { userId } });
  }

  async invalidateOpen(userId: string): Promise<void> {
    await this.db.client.passwordResetToken.updateMany({
      where: { userId, ...open() },
      data: { usedAt: new Date() },
    });
  }

  async create(data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.db.client.passwordResetToken.create({ data });
  }

  findValid(tokenHash: string): Promise<ResetTokenRow | null> {
    return this.db.client.passwordResetToken.findFirst({
      where: { tokenHash, ...open() },
    });
  }

  /** Atualização condicionada: só um de dois consumos simultâneos passa. */
  async consume(id: string): Promise<boolean> {
    const { count } = await this.db.client.passwordResetToken.updateMany({
      where: { id, ...open() },
      data: { usedAt: new Date() },
    });
    return count === 1;
  }
}
