import type { EventLogger } from '../../../../shared/logging/logger.js';
import type { InventoryLogger } from '../../application/ports/inventory-logger.js';

type Event<K extends keyof InventoryLogger> = Parameters<InventoryLogger[K]>[0];

export class PinoInventoryLogger implements InventoryLogger {
  constructor(private readonly logger: EventLogger) {}

  intakeDrafted(fields: Event<'intakeDrafted'>) {
    this.logger.info(
      { event: 'inventory.intake_drafted', ...fields },
      'inventory.intake_drafted',
    );
  }

  parseFallback(fields: Event<'parseFallback'>) {
    this.logger.warn(
      { event: 'inventory.parse_fallback', ...fields },
      'inventory.parse_fallback',
    );
  }

  receiptFailed(fields: Event<'receiptFailed'>) {
    this.logger.warn(
      { event: 'inventory.receipt_failed', ...fields },
      'inventory.receipt_failed',
    );
  }

  nfCollected(fields: Event<'nfCollected'>) {
    const entry = { event: 'inventory.nf_collected', ...fields };
    if (fields.success) this.logger.info(entry, entry.event);
    else this.logger.warn(entry, entry.event);
  }

  stockOutDrafted(fields: Event<'stockOutDrafted'>) {
    this.logger.info(
      { event: 'inventory.stock_out_drafted', ...fields },
      'inventory.stock_out_drafted',
    );
  }

  quickStockOut(fields: Event<'quickStockOut'>) {
    this.logger.info(
      { event: 'inventory.quick_stock_out', ...fields },
      'inventory.quick_stock_out',
    );
  }

  alertsFailed(fields: Event<'alertsFailed'>) {
    this.logger.warn(
      { event: 'inventory.alerts_failed', ...fields },
      'inventory.alerts_failed',
    );
  }

  stockOutConfirmed(fields: Event<'stockOutConfirmed'>) {
    this.logger.info(
      { event: 'inventory.stock_out_confirmed', ...fields },
      'inventory.stock_out_confirmed',
    );
  }

  intakeConfirmed(fields: Event<'intakeConfirmed'>) {
    this.logger.info(
      { event: 'inventory.intake_confirmed', ...fields },
      'inventory.intake_confirmed',
    );
  }

  nfLogFailed(fields: Event<'nfLogFailed'>) {
    this.logger.warn(
      { event: 'inventory.nf_log_failed', ...fields },
      'inventory.nf_log_failed',
    );
  }
}
