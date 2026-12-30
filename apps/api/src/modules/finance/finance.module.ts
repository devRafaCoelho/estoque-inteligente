import { Module } from '@nestjs/common';
import { FinanceController } from './finance.controller.js';
import { FinanceReader } from './finance-reader.js';
import { PurchaseConsumer } from './purchase.consumer.js';
import { PurchaseRepository } from './purchase.repository.js';
import { FinanceQueries } from './queries/finance.queries.js';

@Module({
  controllers: [FinanceController],
  providers: [
    PurchaseRepository,
    PurchaseConsumer,
    FinanceQueries,
    FinanceReader,
  ],
  exports: [FinanceReader],
})
export class FinanceModule {}
