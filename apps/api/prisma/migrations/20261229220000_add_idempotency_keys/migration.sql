-- Respostas guardadas para repetir requisições com `Idempotency-Key` (spec 011).
CREATE TABLE idempotency_keys (
  user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  key          VARCHAR(255) NOT NULL,
  request_hash CHAR(64) NOT NULL,
  status_code  INTEGER NOT NULL,
  response     JSONB NOT NULL,
  created_at   TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ(6) NOT NULL,
  PRIMARY KEY (user_id, key)
);

CREATE INDEX idx_idempotency_keys_expires_at ON idempotency_keys (expires_at);
