-- Liga a entrega do evento ao trace que o originou (ADR-0033).
ALTER TABLE outbox_events ADD COLUMN trace_parent VARCHAR(55);
