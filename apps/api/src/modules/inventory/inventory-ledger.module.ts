import { Module } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { PRODUCT_STOCK } from '../catalog/catalog.collaborators.js';
import { InventoryDirectory } from './adapters/in/inventory-directory.js';
import { ProductStockAdapter } from './adapters/in/product-stock.adapter.js';
import { PrismaStockLedger } from './adapters/out/persistence/prisma-stock-ledger.js';
import { TransactionalUnitOfWork } from './adapters/out/persistence/transactional-unit-of-work.js';
import { SystemClock } from './adapters/out/system-clock.js';
import { CLOCK, type Clock } from './application/ports/clock.js';
import {
  STOCK_LEDGER,
  type StockLedger,
} from './application/ports/stock-ledger.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from './application/ports/unit-of-work.js';
import { ApplyStockChanges } from './application/use-cases/apply-stock-changes.js';
import { EstimateConsumption } from './application/use-cases/estimate-consumption.js';
import { ListStockHistory } from './application/use-cases/list-stock-history.js';

/**
 * Saldo, razão e estimativa. Não importa `CatalogModule`, para que o
 * catálogo possa importá-lo sem ciclo.
 */
@Module({
  providers: [
    {
      provide: STOCK_LEDGER,
      inject: [TransactionRunner],
      useFactory: (tx: TransactionRunner) => new PrismaStockLedger(tx),
    },
    {
      provide: UNIT_OF_WORK,
      inject: [TransactionRunner],
      useFactory: (tx: TransactionRunner) => new TransactionalUnitOfWork(tx),
    },
    { provide: CLOCK, useFactory: () => new SystemClock() },
    {
      provide: EstimateConsumption,
      inject: [STOCK_LEDGER, CLOCK],
      useFactory: (ledger: StockLedger, clock: Clock) =>
        new EstimateConsumption(ledger, clock),
    },
    {
      provide: ApplyStockChanges,
      inject: [UNIT_OF_WORK, STOCK_LEDGER, EstimateConsumption],
      useFactory: (
        uow: UnitOfWork,
        ledger: StockLedger,
        estimates: EstimateConsumption,
      ) => new ApplyStockChanges(uow, ledger, estimates),
    },
    {
      provide: InventoryDirectory,
      inject: [EstimateConsumption],
      useFactory: (estimates: EstimateConsumption) =>
        new InventoryDirectory(estimates),
    },
    {
      provide: ListStockHistory,
      inject: [STOCK_LEDGER],
      useFactory: (ledger: StockLedger) => new ListStockHistory(ledger),
    },
    {
      provide: PRODUCT_STOCK,
      inject: [ApplyStockChanges, ListStockHistory],
      useFactory: (apply: ApplyStockChanges, history: ListStockHistory) =>
        new ProductStockAdapter(apply, history),
    },
  ],
  exports: [
    PRODUCT_STOCK,
    InventoryDirectory,
    STOCK_LEDGER,
    UNIT_OF_WORK,
    CLOCK,
    ApplyStockChanges,
    EstimateConsumption,
  ],
})
export class InventoryLedgerModule {}
