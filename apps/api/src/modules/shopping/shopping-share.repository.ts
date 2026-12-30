import { Inject, Injectable } from '@nestjs/common';
import type { ShoppingListShare } from '../../generated/prisma/client.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { isUuid } from '../../shared/database/uuid.js';

export type ShareRow = ShoppingListShare;

const valid = () => ({ revokedAt: null, expiresAt: { gt: new Date() } });

@Injectable()
export class ShoppingShareRepository {
  constructor(
    @Inject(TransactionRunner) private readonly db: TransactionRunner,
  ) {}

  create(data: {
    listId: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<ShareRow> {
    return this.db.client.shoppingListShare.create({ data });
  }

  async findById(id: string): Promise<ShareRow | null> {
    if (!isUuid(id)) return null;
    return this.db.client.shoppingListShare.findUnique({ where: { id } });
  }

  findValid(tokenHash: string): Promise<ShareRow | null> {
    return this.db.client.shoppingListShare.findFirst({
      where: { tokenHash, ...valid() },
    });
  }

  listValid(userId: string, listId: string): Promise<ShareRow[]> {
    return this.db.client.shoppingListShare.findMany({
      where: { userId, listId, ...valid() },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revoke(id: string): Promise<boolean> {
    const { count } = await this.db.client.shoppingListShare.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count > 0;
  }

  async revokeAllOf(userId: string): Promise<void> {
    await this.db.client.shoppingListShare.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
