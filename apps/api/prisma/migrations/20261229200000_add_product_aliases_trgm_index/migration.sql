-- Atende a busca por trecho e por semelhança nos apelidos (spec 007).
CREATE INDEX idx_product_aliases_alias_trgm
  ON product_aliases USING gin (alias gin_trgm_ops);
