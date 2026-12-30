import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { TransactionRunner } from '../database/transaction-runner.js';
import type { EventLogger } from '../logging/logger.js';
import {
  count,
  observeOutboxFailed,
  recordOutboxLag,
} from '../telemetry/metrics.js';
import {
  telemetryEnabled,
  traced,
  type SpanControl,
} from '../telemetry/tracing.js';
import { EventConsumers, type EventConsumer } from './event-consumers.js';
import { IntegrationEventSchema, type IntegrationEvent } from './events.js';

export const MAX_ATTEMPTS = 8;
const LEASE_SECONDS = 60;
const RETENTION_DAYS = 30;
const CLEANUP_BATCH = 100;
const CLEANUP_EVERY_MS = 60 * 60 * 1000;

/** Espera antes da próxima tentativa: 2 s, 4 s, 8 s… até 5 min. */
export const retryDelaySeconds = (attempts: number) =>
  Math.min(2 ** attempts, 300);

/** Só o nome: mensagens de erro podem conter dados do evento. */
export const errorName = (error: unknown) =>
  error instanceof Error ? error.name : 'unknown';

interface Claimed {
  id: string;
  type: string;
  payload: unknown;
  attempts: number;
  traceParent: string | null;
  lag: number;
}

/** Entrega eventos pendentes, pelo menos uma vez, a cada consumidor. */
@Injectable()
export class OutboxDispatcher {
  private cleanedAt = 0;
  private failed = 0;
  private stopObserving?: () => void;

  constructor(
    @Inject(TransactionRunner) private readonly db: TransactionRunner,
    @Inject(EventConsumers)
    private readonly consumers: Pick<EventConsumers, 'of'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  /** Publica quantos eventos estão parados, sem consultar o banco. */
  observe(): void {
    for (const outcome of ['delivered', 'retry', 'dead']) {
      count('outboxDeliveries', { outcome }, 0);
    }
    this.stopObserving = observeOutboxFailed(() => this.failed);
  }

  unobserve(): void {
    this.stopObserving?.();
  }

  /** Devolve à fila os eventos que esgotaram as tentativas. */
  async retryFailed(eventId?: string): Promise<number> {
    // `processed_events` impede repetir o que já foi aplicado.
    const only = eventId ?? null;
    const requeued = await this.db.client.$executeRaw`
      UPDATE outbox_events
      SET failed_at = NULL, attempts = 0, available_at = now()
      WHERE failed_at IS NOT NULL
        AND (${only}::uuid IS NULL OR id = ${only}::uuid)`;
    this.logger.info({ event: 'outbox.requeued', requeued }, 'outbox.requeued');
    return requeued;
  }

  /** Entrega tudo o que está disponível e devolve quantos eventos tratou. */
  async drain(stopped: () => boolean = () => false): Promise<number> {
    let handled = 0;
    while (!stopped()) {
      const claimed = await this.claim();
      if (!claimed) break;
      await traced(
        'outbox.deliver',
        {
          type: 'consumer',
          parent: claimed.traceParent,
          attributes: {
            'messaging.system': 'outbox',
            'messaging.destination.name': claimed.type,
            'messaging.message.id': claimed.id,
            'outbox.attempt': claimed.attempts,
          },
        },
        (span) => this.deliver(claimed, span),
      );
      handled += 1;
    }
    if (handled) await this.cleanup();
    if (telemetryEnabled()) {
      this.failed = await this.db.client.outboxEvent.count({
        where: { failedAt: { not: null } },
      });
    }
    return handled;
  }

  /** Milissegundos até o próximo evento pendente, ou `null`. */
  async nextDelay(): Promise<number | null> {
    const [row] = await this.db.client.$queryRaw<{ delay: number | null }[]>`
      SELECT (EXTRACT(EPOCH FROM (MIN(available_at) - now())) * 1000)::float8 AS delay
      FROM outbox_events WHERE processed_at IS NULL AND failed_at IS NULL`;
    return row?.delay == null ? null : Math.max(0, Math.ceil(row.delay));
  }

  async cleanup(force = false): Promise<void> {
    if (!force && Date.now() - this.cleanedAt < CLEANUP_EVERY_MS) return;
    this.cleanedAt = Date.now();
    await this.db.client.$executeRaw`
      DELETE FROM outbox_events WHERE id IN (
        SELECT id FROM outbox_events
        WHERE processed_at < now() - make_interval(days => ${RETENTION_DAYS}::int)
        ORDER BY processed_at LIMIT ${CLEANUP_BATCH}
        FOR UPDATE SKIP LOCKED)`;
  }

  /** Reserva um evento. Se o processo cair, a reserva vence sozinha. */
  private async claim(): Promise<Claimed | undefined> {
    const [row] = await this.db.client.$queryRaw<Claimed[]>`
      UPDATE outbox_events
      SET attempts = attempts + 1,
          available_at = now() + make_interval(secs => ${LEASE_SECONDS}::int)
      WHERE id = (
        SELECT id FROM outbox_events
        WHERE processed_at IS NULL AND failed_at IS NULL AND available_at <= now()
        ORDER BY available_at, occurred_at
        LIMIT 1
        FOR UPDATE SKIP LOCKED)
      RETURNING id::text AS id, type, payload, attempts,
        trace_parent AS "traceParent",
        EXTRACT(EPOCH FROM (now() - occurred_at))::float8 AS lag`;
    return row;
  }

  private async deliver(claimed: Claimed, span: SpanControl): Promise<void> {
    const { id: eventId, type, attempts } = claimed;
    const fields = { eventId, type, attempts };
    let failure: string | undefined;

    const parsed = IntegrationEventSchema.safeParse(claimed.payload);
    if (!parsed.success) {
      failure = 'outbox: InvalidEvent';
      this.warn('outbox.delivery_failed', {
        ...fields,
        reason: 'InvalidEvent',
      });
    } else {
      for (const consumer of this.consumers.of(parsed.data)) {
        try {
          await this.consume(eventId, consumer, parsed.data);
        } catch (error) {
          const reason = errorName(error);
          failure ??= `${consumer.name}: ${reason}`;
          this.warn('outbox.delivery_failed', {
            ...fields,
            consumer: consumer.name,
            reason,
          });
        }
      }
    }

    const client = this.db.client;
    if (!failure) {
      await client.$executeRaw`
        UPDATE outbox_events SET processed_at = now(), last_error = NULL
        WHERE id = ${eventId}::uuid`;
      this.logger.info(
        { event: 'outbox.delivered', ...fields },
        'outbox.delivered',
      );
      count('outboxDeliveries', { outcome: 'delivered' });
      recordOutboxLag(type, claimed.lag);
      return;
    }
    span.fail(attempts >= MAX_ATTEMPTS ? 'dead' : 'delivery_failed');
    const lastError = failure.slice(0, 200);
    // `attempts` impede que uma reserva vencida sobrescreva a mais nova.
    if (attempts >= MAX_ATTEMPTS) {
      await client.$executeRaw`
        UPDATE outbox_events SET failed_at = now(), last_error = ${lastError}
        WHERE id = ${eventId}::uuid AND attempts = ${attempts}`;
      this.warn('outbox.dead', fields);
      count('outboxDeliveries', { outcome: 'dead' });
      return;
    }
    await client.$executeRaw`
      UPDATE outbox_events
      SET last_error = ${lastError},
          available_at = now() + make_interval(secs => ${retryDelaySeconds(attempts)}::int)
      WHERE id = ${eventId}::uuid AND attempts = ${attempts}`;
    count('outboxDeliveries', { outcome: 'retry' });
  }

  private async consume(
    eventId: string,
    consumer: EventConsumer,
    event: IntegrationEvent,
  ): Promise<void> {
    await this.db.run(async () => {
      // Uma entrega concorrente espera aqui o desfecho desta.
      const fresh = await this.db.client.$executeRaw`
        INSERT INTO processed_events (event_id, consumer)
        VALUES (${eventId}::uuid, ${consumer.name})
        ON CONFLICT (event_id, consumer) DO NOTHING`;
      if (fresh) await consumer.handle(event);
    });
  }

  private warn(event: string, fields: object): void {
    this.logger.warn({ event, ...fields }, event);
  }
}
