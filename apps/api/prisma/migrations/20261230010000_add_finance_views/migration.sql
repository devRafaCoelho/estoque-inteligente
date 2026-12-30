-- Modelo de leitura do financeiro (spec 013). Meses delimitados em UTC.
CREATE VIEW v_monthly_spend AS
SELECT user_id,
       date_trunc('month', purchased_at AT TIME ZONE 'UTC')::date AS month,
       SUM(total_amount) AS total,
       COUNT(*)::int AS purchases_count
FROM purchases
GROUP BY user_id, date_trunc('month', purchased_at AT TIME ZONE 'UTC')::date;

CREATE VIEW v_monthly_spend_by_category AS
SELECT p.user_id,
       date_trunc('month', p.purchased_at AT TIME ZONE 'UTC')::date AS month,
       COALESCE(i.category, 'other') AS category,
       SUM(i.line_total) AS total,
       COUNT(*)::int AS lines_count
FROM purchase_items i
JOIN purchases p ON p.id = i.purchase_id
WHERE i.line_total IS NOT NULL
GROUP BY p.user_id,
         date_trunc('month', p.purchased_at AT TIME ZONE 'UTC')::date,
         COALESCE(i.category, 'other');

-- Custo semanal estimado dos produtos ativos com preço e consumo.
CREATE VIEW v_product_consumption_cost AS
SELECT id AS product_id,
       user_id,
       household_id,
       name,
       unit,
       avg_weekly_usage AS weekly_usage,
       avg_unit_price AS unit_price,
       ROUND(avg_weekly_usage * avg_unit_price, 2) AS weekly_cost,
       CASE
         WHEN quantity <= 0 THEN 'out'
         WHEN quantity <= min_quantity THEN 'low'
         ELSE 'ok'
       END AS stock_status
FROM products
WHERE active
  AND deleted_at IS NULL
  AND avg_weekly_usage > 0
  AND avg_unit_price > 0;
