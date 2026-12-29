import { Injectable } from '@nestjs/common';
import type {
  AuthProvider,
  UserAuthIdentity,
} from '../../generated/prisma/client.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

export type { AuthProvider };
export type IdentityRow = UserAuthIdentity;

export interface NewIdentity {
  userId: string;
  provider: AuthProvider;
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
}

@Injectable()
export class AuthIdentityRepository {
  constructor(private readonly db: TransactionRunner) {}

  findByProvider(
    provider: AuthProvider,
    providerUserId: string,
  ): Promise<IdentityRow | null> {
    return this.db.client.userAuthIdentity.findUnique({
      where: { provider_providerUserId: { provider, providerUserId } },
    });
  }

  async listProviders(userId: string): Promise<string[]> {
    const rows = await this.db.client.userAuthIdentity.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { provider: true },
    });
    return rows.map((row) => row.provider);
  }

  async create(data: NewIdentity): Promise<void> {
    await this.db.client.userAuthIdentity.create({
      data: { ...data, lastUsedAt: new Date() },
    });
  }

  /** Idempotente, para duas definições de senha simultâneas. */
  async ensureLocal(user: { id: string; email: string }): Promise<void> {
    await this.db.client.userAuthIdentity.createMany({
      data: {
        userId: user.id,
        provider: 'local',
        providerUserId: user.id,
        email: user.email,
        emailVerified: false,
        lastUsedAt: new Date(),
      },
      skipDuplicates: true,
    });
  }

  async deleteAll(userId: string): Promise<void> {
    await this.db.client.userAuthIdentity.deleteMany({ where: { userId } });
  }

  async touchLastUsed(id: string): Promise<void> {
    await this.db.client.userAuthIdentity.update({
      where: { id },
      data: { lastUsedAt: new Date() },
    });
  }
}
