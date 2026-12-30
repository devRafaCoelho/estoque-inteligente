import type { TransactionRunner } from '../../../../../shared/database/transaction-runner.js';
import type { PushDeviceRepository } from '../../../application/ports/push-devices.js';

export class PrismaPushDeviceRepository implements PushDeviceRepository {
  constructor(private readonly db: TransactionRunner) {}

  async list(userId: string): Promise<string[]> {
    const rows = await this.db.client.pushDevice.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => r.token);
  }

  count(userId: string): Promise<number> {
    return this.db.client.pushDevice.count({ where: { userId } });
  }

  async save(userId: string, token: string): Promise<void> {
    const data = { userId, lastSeenAt: new Date() };
    await this.db.client.pushDevice.upsert({
      where: { token },
      create: { token, ...data },
      update: data,
    });
  }

  async remove(userId: string, token: string): Promise<void> {
    await this.db.client.pushDevice.deleteMany({ where: { userId, token } });
  }

  async deleteAll(userId: string): Promise<void> {
    await this.db.client.pushDevice.deleteMany({ where: { userId } });
  }
}
