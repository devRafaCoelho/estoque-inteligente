-- Aparelhos que recebem push nativo pelo FCM (spec 029).
CREATE TABLE push_devices (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token        TEXT NOT NULL UNIQUE,
  last_seen_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  created_at   TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

CREATE INDEX idx_push_devices_user ON push_devices (user_id, created_at DESC);
