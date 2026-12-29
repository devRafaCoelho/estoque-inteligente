-- A imagem do cupom não é guardada (ADR-0009). Nenhum código publicado usa a coluna.
-- A remoção é abortada se houver algum valor, para nunca apagar dados.
DO $$
BEGIN
  LOCK TABLE stock_intakes IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM stock_intakes WHERE media_url IS NOT NULL) THEN
    RAISE EXCEPTION 'stock_intakes.media_url contém valores; remoção abortada';
  END IF;
  ALTER TABLE stock_intakes DROP COLUMN media_url;
END $$;
