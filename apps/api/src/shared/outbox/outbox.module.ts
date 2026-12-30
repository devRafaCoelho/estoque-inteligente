import {
  Global,
  Inject,
  Module,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import type { EventLogger } from '../logging/logger.js';
import { EventConsumers } from './event-consumers.js';
import { Outbox } from './outbox.js';
import { OutboxDispatcher } from './outbox-dispatcher.js';
import { OutboxJobsController } from './outbox-jobs.controller.js';
import { OutboxWorker } from './outbox-worker.js';

@Global()
@Module({
  controllers: [OutboxJobsController],
  providers: [
    Outbox,
    EventConsumers,
    OutboxDispatcher,
    {
      provide: OutboxWorker,
      inject: [Outbox, OutboxDispatcher, PinoLogger],
      useFactory: (
        outbox: Outbox,
        dispatcher: OutboxDispatcher,
        logger: EventLogger,
      ) => {
        const worker = new OutboxWorker(dispatcher, logger);
        outbox.onCommitted(() => worker.wake());
        return worker;
      },
    },
  ],
  exports: [Outbox, EventConsumers, OutboxDispatcher, OutboxWorker],
})
export class OutboxModule implements OnApplicationBootstrap, OnModuleDestroy {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly worker: OutboxWorker,
    private readonly dispatcher: OutboxDispatcher,
  ) {}

  /** Depois que todos os módulos registraram seus consumidores. */
  onApplicationBootstrap(): void {
    this.dispatcher.observe();
    // Nos testes, a entrega é chamada explicitamente.
    if (this.config.env !== 'test') this.worker.start();
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker.stop();
    this.dispatcher.unobserve();
  }
}
