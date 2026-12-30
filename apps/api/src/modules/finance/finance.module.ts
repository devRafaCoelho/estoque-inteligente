import { Module } from '@nestjs/common';
import { FinanceReader } from './finance-reader.js';
import { PurchaseConsumer } from './purchase.consumer.js';
import { PurchaseRepository } from './purchase.repository.js';
import { FinanceQueries } from './queries/finance.queries.js';

@Module({
  providers: [
    PurchaseRepository,
    PurchaseConsumer,
    FinanceQueries,
    FinanceReader,
  ],
  exports: [FinanceReader],
})
export class FinanceModule {}
