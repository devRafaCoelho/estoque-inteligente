-- Eventos gravados na mesma transação da escrita e entregues depois (spec 012).
CREATE TABLE outbox_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type         VARCHAR(80) NOT NULL,
  user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  payload      JSONB NOT NULL,
  occurred_at  TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  available_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  attempts     INTEGER NOT NULL DEFAULT 0,
  processed_at TIMESTAMPTZ(6),
  failed_at    TIMESTAMPTZ(6),
  last_error   VARCHAR(200)
);

-- Reserva do próximo evento e cálculo da próxima execução.
CREATE INDEX idx_outbox_events_pending ON outbox_events (available_at)
  WHERE processed_at IS NULL AND failed_at IS NULL;
-- Limpeza dos eventos entregues.
CREATE INDEX idx_outbox_events_processed_at ON outbox_events (processed_at)
  WHERE processed_at IS NOT NULL;
-- Limpeza na exclusão de conta.
CREATE INDEX idx_outbox_events_user ON outbox_events (user_id);

-- Um registro por consumidor que já aplicou o efeito do evento.
CREATE TABLE processed_events (
  event_id     UUID NOT NULL REFERENCES outbox_events (id) ON DELETE CASCADE,
  consumer     VARCHAR(80) NOT NULL,
  processed_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, consumer)
);
