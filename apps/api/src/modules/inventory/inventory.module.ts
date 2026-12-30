import {
  Module,
  type DynamicModule,
  type InjectionToken,
  type OnModuleInit,
  type Provider,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../../shared/config/config.js';
import {
  HOUSEHOLD_SCOPE_RESOLVER,
  type HouseholdScopeResolver,
} from '../../shared/household-scope/household-scope.resolver.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { CatalogDirectoryService } from '../catalog/catalog-directory.service.js';
import { DailyRateLimiter } from '../../shared/rate-limit/daily-rate-limiter.js';
import { ItemTextReader } from './adapters/in/item-text-reader.js';
import { IntakeDraftsFacade } from './adapters/in/intake-drafts.facade.js';
import { AiClient } from './adapters/out/ai/ai-client.js';
import { FallbackTextParser } from './adapters/out/ai/fallback-text-parser.js';
import { GeminiTextParser } from './adapters/out/ai/gemini-text-parser.js';
import { HeuristicTextParser } from './adapters/out/ai/heuristic-text-parser.js';
import { IntakeDrafter } from './application/intake-drafter.js';
import {
  TEXT_PARSER,
  type TextParser,
} from './application/ports/text-parser.js';
import { ParseIntakeText } from './application/use-cases/parse-intake-text.js';
import { ReceiptUploadInterceptor } from './adapters/in/http/receipt-upload.js';
import { GeminiReceiptParser } from './adapters/out/ai/gemini-receipt-parser.js';
import { UnavailableReceiptParser } from './adapters/out/ai/unavailable-receipt-parser.js';
import {
  RECEIPT_PARSER,
  type ReceiptParser,
} from './application/ports/receipt-parser.js';
import { ParseReceiptPhoto } from './application/use-cases/parse-receipt-photo.js';
import { NfController } from './adapters/in/http/nf.controller.js';
import { NfCollectorFactory } from './adapters/out/nf/nf-collector-factory.js';
import { portalCollectors } from './adapters/out/nf/nf-collectors.js';
import {
  PORTAL_FETCH,
  type FetchLike,
} from './adapters/out/nf/portal-client.js';
import { PrismaNfCollectorLog } from './adapters/out/persistence/prisma-nf-collector-log.js';
import {
  NF_COLLECTOR_LOG,
  type NfCollectorLog,
} from './application/ports/nf-collector-log.js';
import {
  NF_COLLECTOR_REGISTRY,
  type NfCollectorRegistry,
} from './application/ports/nf-collector-registry.js';
import { GetNfCoverage } from './application/use-cases/get-nf-coverage.js';
import { GetNfStats } from './application/use-cases/get-nf-stats.js';
import { ParseNfQr } from './application/use-cases/parse-nf-qr.js';
import { IntakesController } from './adapters/in/http/intakes.controller.js';
import { registerInventoryErrors } from './adapters/in/http/inventory-errors.js';
import { CatalogAdapter } from './adapters/out/catalog/catalog-adapter.js';
import { CatalogProductMatcher } from './adapters/out/catalog/catalog-product-matcher.js';
import { PrismaIntakeRepository } from './adapters/out/persistence/prisma-intake-repository.js';
import { PinoInventoryLogger } from './adapters/out/pino-inventory-logger.js';
import { CLOCK, type Clock } from './application/ports/clock.js';
import {
  INTAKE_REPOSITORY,
  type IntakeRepository,
} from './application/ports/intake-repository.js';
import {
  INVENTORY_LOGGER,
  type InventoryLogger,
} from './application/ports/inventory-logger.js';
import {
  PRODUCT_CATALOG,
  type ProductCatalog,
} from './application/ports/product-catalog.js';
import {
  PRODUCT_MATCHER,
  type ProductMatcher,
} from './application/ports/product-matcher.js';
import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from './application/ports/unit-of-work.js';
import { CancelIntake } from './application/use-cases/cancel-intake.js';
import { ClearIntakeDrafts } from './application/use-cases/clear-intake-drafts.js';
import { CreateManualIntake } from './application/use-cases/create-manual-intake.js';
import { GetIntake } from './application/use-cases/get-intake.js';
import { ListIntakes } from './application/use-cases/list-intakes.js';
import { UpdateIntake } from './application/use-cases/update-intake.js';
import { CancelStockOut } from './application/use-cases/cancel-stock-out.js';
import { ClearStockOutDrafts } from './application/use-cases/clear-stock-out-drafts.js';
import { CreateStockOutDraft } from './application/use-cases/create-stock-out-draft.js';
import { GetStockOut } from './application/use-cases/get-stock-out.js';
import { ListStockOuts } from './application/use-cases/list-stock-outs.js';
import { UpdateStockOut } from './application/use-cases/update-stock-out.js';
import { ParseStockOutText } from './application/use-cases/parse-stock-out-text.js';
import { EstimateConsumption } from './application/use-cases/estimate-consumption.js';
import { StockOutDrafter } from './application/stock-out-drafts.js';
import {
  STOCK_OUT_REPOSITORY,
  type StockOutRepository,
} from './application/ports/stock-out-repository.js';
import {
  STOCK_LEDGER,
  type StockLedger,
} from './application/ports/stock-ledger.js';
import { PrismaStockOutRepository } from './adapters/out/persistence/prisma-stock-out-repository.js';
import { StockOutsController } from './adapters/in/http/stock-outs.controller.js';
import { QuickStockOut } from './application/quick-stock-out.js';
import { QuickConsume } from './application/use-cases/quick-consume.js';
import { QuickMarkOut } from './application/use-cases/quick-mark-out.js';
import { ApplyStockChanges } from './application/use-cases/apply-stock-changes.js';
import {
  EVENT_PUBLISHER,
  type EventPublisher,
} from './application/ports/event-publisher.js';
import { OutboxEventPublisher } from './adapters/out/outbox-event-publisher.js';
import { Outbox } from '../../shared/outbox/outbox.js';
import { QuickStockOutController } from './adapters/in/http/quick-stock-out.controller.js';
import { Confirmer } from './application/confirmation.js';
import { ConfirmStockOut } from './application/use-cases/confirm-stock-out.js';
import {
  IDEMPOTENCY_GUARD,
  type IdempotencyGuard,
} from './application/ports/idempotency-guard.js';
import { SharedIdempotencyGuard } from './adapters/out/shared-idempotency-guard.js';
import { IdempotencyStore } from '../../shared/idempotency/idempotency.store.js';
import { ConfirmIntake } from './application/use-cases/confirm-intake.js';
import { InventoryLedgerModule } from './inventory-ledger.module.js';

/** Dependência declarada com o tipo que o token entrega. */
interface Dep<T> {
  token: InjectionToken;
  readonly type?: T;
}
const dep = <T>(token: InjectionToken): Dep<T> => ({ token });
type Values<D extends Dep<unknown>[]> = {
  [K in keyof D]: D[K] extends Dep<infer T> ? T : never;
};

function provide<D extends Dep<unknown>[]>(
  token: InjectionToken,
  deps: [...D],
  build: (...values: Values<D>) => unknown,
): Provider {
  return {
    provide: token,
    inject: deps.map((d) => d.token),
    useFactory: build,
  };
}

function useCase<D extends Dep<unknown>[]>(
  Type: new (...values: Values<D>) => unknown,
  ...deps: [...D]
): Provider {
  return provide(Type, deps, (...values) => new Type(...values));
}

const uow = dep<UnitOfWork>(UNIT_OF_WORK);
const clock = dep<Clock>(CLOCK);
const intakes = dep<IntakeRepository>(INTAKE_REPOSITORY);
const catalog = dep<ProductCatalog>(PRODUCT_CATALOG);
const logger = dep<InventoryLogger>(INVENTORY_LOGGER);
const matcher = dep<ProductMatcher>(PRODUCT_MATCHER);
const drafter = dep<IntakeDrafter>(IntakeDrafter);
const config = dep<AppConfig>(APP_CONFIG);
const registry = dep<NfCollectorRegistry>(NF_COLLECTOR_REGISTRY);
const attempts = dep<NfCollectorLog>(NF_COLLECTOR_LOG);
const stockOuts = dep<StockOutRepository>(STOCK_OUT_REPOSITORY);
const ledger = dep<StockLedger>(STOCK_LEDGER);
const parser = dep<TextParser>(TEXT_PARSER);
const estimates = dep<EstimateConsumption>(EstimateConsumption);
const outDrafter = dep<StockOutDrafter>(StockOutDrafter);
const apply = dep<ApplyStockChanges>(ApplyStockChanges);
const events = dep<EventPublisher>(EVENT_PUBLISHER);
const confirmer = dep<Confirmer>(Confirmer);
const directory = dep<CatalogDirectoryService>(CatalogDirectoryService);

@Module({
  controllers: [
    IntakesController,
    NfController,
    StockOutsController,
    QuickStockOutController,
  ],
  providers: [
    provide(
      INTAKE_REPOSITORY,
      [dep<TransactionRunner>(TransactionRunner)],
      (tx) => new PrismaIntakeRepository(tx),
    ),
    provide(PRODUCT_CATALOG, [directory], (d) => new CatalogAdapter(d)),
    provide(PRODUCT_MATCHER, [directory], (d) => new CatalogProductMatcher(d)),
    provide(
      INVENTORY_LOGGER,
      [dep<EventLogger>(PinoLogger)],
      (l) => new PinoInventoryLogger(l),
    ),
    useCase(CreateManualIntake, uow, intakes, catalog, clock, logger),
    useCase(ListIntakes, intakes),
    useCase(GetIntake, intakes),
    useCase(UpdateIntake, uow, intakes, catalog, clock),
    useCase(CancelIntake, uow, intakes, clock),
    useCase(ClearIntakeDrafts, intakes, clock),
    useCase(IntakeDrafter, uow, intakes, matcher, clock, logger),
    provide(TEXT_PARSER, [config, logger], ({ ai }, log) => {
      const heuristic = new HeuristicTextParser();
      if (!ai.apiKey) return heuristic;
      const client = new AiClient({ ...ai, apiKey: ai.apiKey });
      return new FallbackTextParser(
        new GeminiTextParser(client),
        heuristic,
        log,
      );
    }),
    useCase(ParseIntakeText, dep<TextParser>(TEXT_PARSER), catalog, drafter),
    provide(RECEIPT_PARSER, [config, logger], ({ ai }, log) =>
      ai.apiKey
        ? new GeminiReceiptParser(
            new AiClient({ ...ai, apiKey: ai.apiKey }),
            log,
          )
        : new UnavailableReceiptParser(),
    ),
    useCase(
      ParseReceiptPhoto,
      dep<ReceiptParser>(RECEIPT_PARSER),
      catalog,
      drafter,
    ),
    ReceiptUploadInterceptor,
    {
      provide: PORTAL_FETCH,
      useValue: ((url, init) => fetch(url, init)) satisfies FetchLike,
    },
    provide(
      NF_COLLECTOR_REGISTRY,
      [config, dep<FetchLike>(PORTAL_FETCH)],
      ({ nf }, fetcher) =>
        new NfCollectorFactory(portalCollectors(fetcher), nf),
    ),
    provide(
      NF_COLLECTOR_LOG,
      [dep<TransactionRunner>(TransactionRunner)],
      (tx) => new PrismaNfCollectorLog(tx),
    ),
    useCase(ParseNfQr, registry, attempts, drafter, logger),
    useCase(GetNfCoverage, registry),
    useCase(GetNfStats, attempts),
    provide(
      STOCK_OUT_REPOSITORY,
      [dep<TransactionRunner>(TransactionRunner)],
      (tx) => new PrismaStockOutRepository(tx),
    ),
    useCase(StockOutDrafter, uow, stockOuts, clock, logger),
    useCase(ParseStockOutText, parser, catalog, matcher, ledger, outDrafter),
    useCase(CreateStockOutDraft, catalog, ledger, estimates, outDrafter),
    useCase(ListStockOuts, stockOuts),
    useCase(GetStockOut, stockOuts),
    useCase(UpdateStockOut, uow, stockOuts, ledger, clock),
    useCase(CancelStockOut, uow, stockOuts, clock),
    useCase(ClearStockOutDrafts, stockOuts, clock),
    provide(
      EVENT_PUBLISHER,
      [dep<Outbox>(Outbox)],
      (outbox) => new OutboxEventPublisher(outbox),
    ),
    useCase(QuickStockOut, uow, apply, catalog, events, clock, logger),
    useCase(QuickConsume, dep<QuickStockOut>(QuickStockOut)),
    useCase(QuickMarkOut, dep<QuickStockOut>(QuickStockOut)),
    provide(
      IDEMPOTENCY_GUARD,
      [dep<IdempotencyStore>(IdempotencyStore)],
      (store) => new SharedIdempotencyGuard(store),
    ),
    useCase(Confirmer, uow, dep<IdempotencyGuard>(IDEMPOTENCY_GUARD)),
    useCase(
      ConfirmStockOut,
      confirmer,
      stockOuts,
      ledger,
      apply,
      catalog,
      events,
      clock,
      logger,
    ),
    useCase(
      ConfirmIntake,
      confirmer,
      intakes,
      apply,
      catalog,
      events,
      clock,
      logger,
    ),
    useCase(
      IntakeDraftsFacade,
      dep<HouseholdScopeResolver>(HOUSEHOLD_SCOPE_RESOLVER),
      dep<ParseIntakeText>(ParseIntakeText),
      dep<ParseStockOutText>(ParseStockOutText),
    ),
    provide(
      ItemTextReader,
      [parser, dep<DailyRateLimiter>(DailyRateLimiter)],
      (main, limiter) =>
        new ItemTextReader(main, new HeuristicTextParser(), limiter),
    ),
  ],
  exports: [IntakeDraftsFacade, ItemTextReader],
})
export class InventoryModule implements OnModuleInit {
  /** `catalogModule` é a mesma instância usada pela aplicação. */
  static withDeps(catalogModule: DynamicModule): DynamicModule {
    return {
      module: InventoryModule,
      imports: [InventoryLedgerModule, catalogModule],
    };
  }

  constructor(private readonly errors: DomainErrorRegistry) {}

  onModuleInit(): void {
    registerInventoryErrors(this.errors);
  }
}
