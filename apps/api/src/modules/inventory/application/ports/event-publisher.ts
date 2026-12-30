import type {
  IntakeConfirmed,
  StockOutConfirmed,
} from '../../domain/events.js';

/** Anuncia fatos do estoque dentro da unidade de trabalho corrente. */
export interface EventPublisher {
  /** Reserva e devolve o id do gasto quando a entrada tem preço. */
  intakeConfirmed(event: IntakeConfirmed): Promise<string | null>;
  stockOutConfirmed(event: StockOutConfirmed): Promise<void>;
}
export const EVENT_PUBLISHER = Symbol('EVENT_PUBLISHER');
