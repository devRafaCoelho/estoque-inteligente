import { count } from '../../../../shared/telemetry/metrics.js';
import type { InventoryLogger } from '../../application/ports/inventory-logger.js';
import { RECEIPT_FAILURE_CODES } from '../../domain/errors.js';
import type { IntakeSource } from '../../domain/intake.js';

type Event<K extends keyof InventoryLogger> = Parameters<InventoryLogger[K]>[0];

const SOURCES: IntakeSource[] = [
  'natural_language',
  'nf_qr',
  'receipt_photo',
  'manual',
  'chat',
];

/** Transforma os eventos do estoque em métricas, sem ids. */
export class MeteredInventoryLogger implements InventoryLogger {
  constructor(private readonly inner: InventoryLogger) {
    for (const source of SOURCES) {
      count('intakesDrafted', { source }, 0);
      count('intakesConfirmed', { source, corrected: 'false' }, 0);
      if (source !== 'manual') {
        count('intakesConfirmed', { source, corrected: 'true' }, 0);
      }
    }
    count('receiptsParsed', { outcome: 'success', code: 'none' }, 0);
    for (const code of RECEIPT_FAILURE_CODES) {
      count('receiptsParsed', { outcome: 'failure', code }, 0);
    }
  }

  intakeDrafted(event: Event<'intakeDrafted'>) {
    this.inner.intakeDrafted(event);
    count('intakesDrafted', { source: event.source });
    if (event.source === 'receipt_photo') {
      count('receiptsParsed', { outcome: 'success', code: 'none' });
    }
  }

  receiptFailed(event: Event<'receiptFailed'>) {
    this.inner.receiptFailed(event);
    count('receiptsParsed', { outcome: 'failure', code: event.code });
  }

  nfCollected(event: Event<'nfCollected'>) {
    this.inner.nfCollected(event);
    count('nfCollections', {
      state: event.stateCode,
      outcome: event.success ? 'success' : 'failure',
      code: event.code ?? 'none',
    });
  }

  intakeConfirmed(event: Event<'intakeConfirmed'>) {
    this.inner.intakeConfirmed(event);
    count('intakesConfirmed', {
      source: event.source,
      corrected: String(event.corrected),
    });
  }

  parseFallback(event: Event<'parseFallback'>) {
    this.inner.parseFallback(event);
  }

  stockOutDrafted(event: Event<'stockOutDrafted'>) {
    this.inner.stockOutDrafted(event);
  }

  stockOutConfirmed(event: Event<'stockOutConfirmed'>) {
    this.inner.stockOutConfirmed(event);
  }

  nfLogFailed(event: Event<'nfLogFailed'>) {
    this.inner.nfLogFailed(event);
  }
}
