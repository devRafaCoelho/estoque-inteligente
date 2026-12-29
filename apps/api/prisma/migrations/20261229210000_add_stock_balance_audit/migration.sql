-- Auditoria de toda alteração de saldo (spec 008).
-- `actor_id` não tem chave estrangeira: uma ação referencial alteraria
-- ou apagaria registros que devem permanecer imutáveis.
CREATE TABLE stock_balance_audits (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id      UUID NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  quantity_before NUMERIC(12, 3) NOT NULL,
  quantity_after  NUMERIC(12, 3) NOT NULL,
  actor_id        UUID,
  origin          VARCHAR(40) NOT NULL DEFAULT 'unattributed',
  changed_at      TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX idx_stock_balance_audits_product
  ON stock_balance_audits (product_id, changed_at DESC);

-- Autor e origem vêm de parâmetros locais à transação. Depois que uma
-- transação os usa, a conexão devolve texto vazio em vez de NULL.
CREATE FUNCTION audit_stock_balance() RETURNS trigger AS $$
DECLARE
  previous NUMERIC(12, 3);
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.quantity <= 0 THEN
      RETURN NULL;
    END IF;
    previous := 0;
  ELSE
    IF NEW.quantity = OLD.quantity THEN
      RETURN NULL;
    END IF;
    previous := OLD.quantity;
  END IF;

  INSERT INTO stock_balance_audits
    (product_id, quantity_before, quantity_after, actor_id, origin)
  VALUES (
    NEW.id,
    previous,
    NEW.quantity,
    NULLIF(current_setting('estoque.actor_id', true), '')::uuid,
    COALESCE(NULLIF(current_setting('estoque.audit_origin', true), ''), 'unattributed')
  );
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_products_audit_balance
  AFTER INSERT OR UPDATE OF quantity ON products
  FOR EACH ROW EXECUTE FUNCTION audit_stock_balance();

-- A única remoção aceita é a cascata de um produto apagado fisicamente.
CREATE FUNCTION forbid_stock_balance_audit_change() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE'
     AND NOT EXISTS (SELECT 1 FROM products WHERE id = OLD.product_id) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'stock_balance_audits é imutável'
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_stock_balance_audits_immutable
  BEFORE UPDATE OR DELETE ON stock_balance_audits
  FOR EACH ROW EXECUTE FUNCTION forbid_stock_balance_audit_change();
