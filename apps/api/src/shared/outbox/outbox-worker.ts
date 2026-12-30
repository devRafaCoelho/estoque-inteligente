import type { EventLogger } from '../logging/logger.js';
import { errorName, type OutboxDispatcher } from './outbox-dispatcher.js';

const FAILURE_DELAY_MS = 30_000;
const MIN_DELAY_MS = 50;

/**
 * Decide quando entregar: na subida, após cada commit e enquanto houver
 * pendências. Ocioso, não consulta o banco (ADR-0028).
 */
export class OutboxWorker {
  private running = false;
  private again = false;
  private current: Promise<void> | undefined;
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly dispatcher: Pick<OutboxDispatcher, 'drain' | 'nextDelay'>,
    private readonly logger: EventLogger,
  ) {}

  get scheduled(): boolean {
    return this.timer !== undefined;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.wake();
  }

  /** Para de buscar eventos e espera a entrega em curso. */
  async stop(): Promise<void> {
    this.running = false;
    this.clear();
    await this.current;
  }

  wake(): void {
    if (!this.running) return;
    if (this.current) {
      this.again = true;
      return;
    }
    this.clear();
    this.current = this.loop().finally(() => {
      this.current = undefined;
      if (this.again) this.wake();
    });
  }

  private clear(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private async loop(): Promise<void> {
    let delay: number | null;
    do {
      this.again = false;
      try {
        await this.dispatcher.drain(() => !this.running);
        delay = this.running ? await this.dispatcher.nextDelay() : null;
      } catch (error) {
        this.logger.warn(
          { event: 'outbox.worker_failed', reason: errorName(error) },
          'outbox.worker_failed',
        );
        delay = FAILURE_DELAY_MS;
      }
    } while (this.again && this.running);
    this.again = false;
    if (this.running && delay !== null) {
      this.timer = setTimeout(
        () => {
          this.timer = undefined;
          this.wake();
        },
        Math.max(delay, MIN_DELAY_MS),
      );
      this.timer.unref();
    }
  }
}
