import type { BrazilianState, ReferenceOption } from '@estoque/contracts';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

const OPTIONS = {
  where: { active: true },
  orderBy: [{ sortOrder: 'asc' as const }, { label: 'asc' as const }],
  select: { code: true, label: true },
};

@Injectable()
export class ReferenceRepository {
  constructor(private readonly db: TransactionRunner) {}

  listCategories(): Promise<ReferenceOption[]> {
    return this.db.client.productCategoryOption.findMany(OPTIONS);
  }

  listUnits(): Promise<ReferenceOption[]> {
    return this.db.client.stockUnitOption.findMany(OPTIONS);
  }

  listStates(): Promise<BrazilianState[]> {
    return this.db.client.brazilianState.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { code: true, name: true },
    });
  }
}
