import { Injectable } from '@nestjs/common';
import type {
  EventOf,
  IntegrationEvent,
  IntegrationEventType,
} from './events.js';

export interface EventConsumer<
  T extends IntegrationEventType = IntegrationEventType,
> {
  /** Nome estável, gravado em `processed_events`. */
  readonly name: string;
  readonly types: readonly T[];
  /** Roda na mesma transação que registra o consumo. */
  handle(event: EventOf<T>): Promise<void>;
}

/** Registro em que os módulos inscrevem consumidores ao iniciar. */
@Injectable()
export class EventConsumers {
  private readonly consumers = new Map<string, EventConsumer>();

  register<T extends IntegrationEventType>(consumer: EventConsumer<T>): void {
    if (this.consumers.has(consumer.name)) {
      throw new Error(`Consumidor duplicado: ${consumer.name}`);
    }
    this.consumers.set(consumer.name, {
      name: consumer.name,
      types: consumer.types,
      handle: (event) => consumer.handle(event as EventOf<T>),
    });
  }

  of(event: Pick<IntegrationEvent, 'type'>): EventConsumer[] {
    return [...this.consumers.values()].filter((c) =>
      c.types.includes(event.type),
    );
  }
}
