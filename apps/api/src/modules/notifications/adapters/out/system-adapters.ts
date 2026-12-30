import { randomUUID } from 'node:crypto';
import type { EventLogger } from '../../../../shared/logging/logger.js';
import type { Clock, IdGenerator } from '../../application/ports/clock.js';
import type { NotificationsLogger } from '../../application/ports/notifications-logger.js';

export class SystemClock implements Clock, IdGenerator {
  now(): Date {
    return new Date();
  }

  next(): string {
    return randomUUID();
  }
}

type Event<K extends keyof NotificationsLogger> = Parameters<
  NotificationsLogger[K]
>[0];

export class PinoNotificationsLogger implements NotificationsLogger {
  constructor(private readonly logger: EventLogger) {}

  created(fields: Event<'created'>) {
    this.write('info', 'notifications.created', fields);
  }
  evaluationFailed(fields: Event<'evaluationFailed'>) {
    this.write('warn', 'notifications.evaluation_failed', fields);
  }
  pushFailed(fields: Event<'pushFailed'>) {
    this.write('warn', 'notifications.push_failed', fields);
  }
  deliveryFailed(fields: Event<'deliveryFailed'>) {
    this.write('warn', 'notifications.delivery_failed', fields);
  }
  jobFinished(fields: Event<'jobFinished'>) {
    this.write('info', 'notifications.job_finished', fields);
  }

  private write(level: 'info' | 'warn', event: string, fields: object) {
    this.logger[level]({ event, ...fields }, event);
  }
}
