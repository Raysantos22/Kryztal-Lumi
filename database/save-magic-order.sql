-- Install as the schema owner after checkout.sql, checkout-role.sql and the
-- original shop migrations, before claim-magic-order.sql. Keep lumi_checkout
-- outside the exposed schemas.
BEGIN;

-- Both the save and the dispatch gate require an exact match to one of the
-- fifteen possible baskets. Compare JSON numbers directly, without coercing
-- strings, truncating fractions or casting untrusted receipt fields.
CREATE OR REPLACE FUNCTION lumi_checkout.magic_order_prices(p_entry jsonb)
RETURNS TABLE (
  blush int, gloss int, qty int, blush_total int, gloss_total int,
  subtotal int, shipping_fee int, total int
)
LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog
AS $prices$
  WITH quantities AS (
    SELECT b.n AS blush, g.n AS gloss, 89 * least(b.n, g.n) AS discount
      FROM generate_series(0, 3) AS b(n)
      CROSS JOIN generate_series(0, 3) AS g(n)
     WHERE b.n + g.n > 0
       AND p_entry->'blush' = to_jsonb(b.n)
       AND p_entry->'gloss' = to_jsonb(g.n)
  ), allocation AS (
    -- Match the POS: move the discount to blush only when three glosses
    -- cannot share it evenly in cents. Both unit prices must stay exact.
    SELECT *, CASE WHEN (discount * 100) % nullif(gloss, 0) <> 0
                   THEN discount ELSE 0 END AS blush_discount
      FROM quantities
  ), basket AS (
    SELECT blush, gloss, blush + gloss AS qty,
           419 * blush - blush_discount AS blush_total,
           289 * gloss - (discount - blush_discount) AS gloss_total,
           CASE WHEN blush = 0 AND gloss = 1 THEN 80 ELSE 0 END AS shipping_fee
      FROM allocation
  )
  SELECT b.blush, b.gloss, b.qty, b.blush_total, b.gloss_total,
         b.blush_total + b.gloss_total, b.shipping_fee,
         b.blush_total + b.gloss_total + b.shipping_fee
    FROM basket AS b
   WHERE p_entry->'qty' = to_jsonb(b.qty)
     AND p_entry->'total' = to_jsonb(b.blush_total + b.gloss_total + b.shipping_fee)
$prices$;
REVOKE ALL ON FUNCTION lumi_checkout.magic_order_prices(jsonb)
  FROM PUBLIC, anon, authenticated, service_role, lumi_checkout_app;

CREATE OR REPLACE FUNCTION lumi_checkout.save_magic_order(
  p_shop text, p_owner uuid, p_entry jsonb, p_customer jsonb
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_ref text := p_entry->>'ref';
  v_prices record;
  v_order_id uuid;
  v_constraint text;
BEGIN
  IF p_shop IS DISTINCT FROM '1022143038' OR p_owner IS NULL
     OR pg_catalog.jsonb_typeof(p_entry) IS DISTINCT FROM 'object'
     OR pg_catalog.jsonb_typeof(p_customer) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid checkout request' USING ERRCODE = '22023';
  END IF;

  -- Reject extra receipt fields, including any supplied POS ID, status,
  -- customer data or destination. Only server-validated area IDs are copied.
  SELECT * INTO v_prices FROM lumi_checkout.magic_order_prices(p_entry);
  IF (
    FOUND
    AND p_entry->'scale' IN ('1'::jsonb, '100'::jsonb)
    AND p_entry->'preview' = 'false'::jsonb
    AND v_ref ~ '^KL-[0-9A-F]{16}$'
    AND p_entry->>'when' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$'
    AND pg_catalog.jsonb_typeof(p_entry->'fingerprint') = 'string'
    AND p_entry->>'fingerprint' ~ '^[0-9a-f]{64}$'
    AND pg_catalog.jsonb_typeof(p_entry->'verification') = 'string'
    AND p_entry->>'verification' ~ '^[0-9a-f]{64}$'
    AND p_entry - ARRAY['ref','qty','blush','gloss','total','scale','preview','when','fingerprint','verification'] = '{}'::jsonb
  ) IS NOT TRUE THEN
    RAISE EXCEPTION 'Invalid pending receipt' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM (VALUES
      ('name',2,90), ('phone',11,11), ('address_line',3,200),
      ('barangay',1,200), ('city',1,200), ('province',1,200), ('landmark',0,100)
    ) AS f(k,lo,hi)
    WHERE (f.k <> 'landmark' OR p_customer->>f.k IS NOT NULL)
      AND (pg_catalog.jsonb_typeof(p_customer->f.k) IS DISTINCT FROM 'string'
        OR pg_catalog.length(pg_catalog.btrim(p_customer->>f.k)) NOT BETWEEN f.lo AND f.hi
        OR p_customer->>f.k ~ '[[:cntrl:]]')
  ) OR p_customer->>'phone' !~ '^09[0-9]{9}$' OR EXISTS (
    SELECT 1 FROM (VALUES ('province_id'), ('district_id'), ('commune_id')) AS f(k)
    WHERE pg_catalog.jsonb_typeof(p_customer->f.k) IS DISTINCT FROM 'string'
       OR p_customer->>f.k !~ '^[a-zA-Z0-9_.-]{1,64}$'
  ) THEN
    RAISE EXCEPTION 'Invalid delivery details' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM lumi_checkout.leases
    WHERE shop = p_shop AND owner = p_owner
      AND expires > pg_catalog.clock_timestamp() + interval '15 seconds'
    FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO lumi_checkout.receipts (shop, ref, entry)
  VALUES (p_shop, 'order:' || v_ref,
    p_entry || pg_catalog.jsonb_build_object('destination', pg_catalog.jsonb_build_object(
      'province_id', p_customer->>'province_id',
      'district_id', p_customer->>'district_id',
      'commune_id', p_customer->>'commune_id'
    )))
  ON CONFLICT (shop, ref) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO public.orders (
    order_no, status, payment_method, payment_status, customer_name, customer_phone,
    address_line, barangay, city, province, landmark, shipping_zone_name,
    subtotal, shipping_fee, total, currency, created_at
  ) VALUES (
    v_ref, 'new', 'cod', 'unpaid', pg_catalog.btrim(p_customer->>'name'), p_customer->>'phone',
    pg_catalog.btrim(p_customer->>'address_line'), pg_catalog.btrim(p_customer->>'barangay'),
    pg_catalog.btrim(p_customer->>'city'), pg_catalog.btrim(p_customer->>'province'),
    NULLIF(pg_catalog.btrim(p_customer->>'landmark'), ''),
    CASE WHEN v_prices.shipping_fee = 0 THEN 'Free shipping nationwide' ELSE 'Standard shipping nationwide' END,
    v_prices.subtotal, v_prices.shipping_fee, v_prices.total, 'PHP', (p_entry->>'when')::timestamptz
  ) RETURNING id INTO v_order_id;

  -- Pancake handles stock. Use the same exact unit prices as the POS.
  INSERT INTO public.order_items (
    order_id, product_name, product_slug, unit_price, quantity, line_total, stock_reserved, position
  )
  SELECT v_order_id, i.name, i.slug, i.line_total::numeric / i.quantity, i.quantity, i.line_total, false, i.pos
    FROM (VALUES
      ('Magic Blush Lip Balm', 'magic-blush', v_prices.blush, v_prices.blush_total, 0),
      ('Magic Lip Gloss', 'magic-lip-gloss', v_prices.gloss, v_prices.gloss_total, (v_prices.blush > 0)::int)
    ) AS i(name, slug, quantity, line_total, pos)
   WHERE i.quantity > 0;
  INSERT INTO public.order_events (order_id, status, note)
    VALUES (v_order_id, 'new', 'Order placed — cash on delivery');
  RETURN true;
EXCEPTION WHEN unique_violation THEN
  -- An existing legacy order must also roll back the private receipt insert.
  GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
  IF v_constraint = 'orders_order_no_key' THEN RETURN false; END IF;
  RAISE;
END;
$$;

REVOKE ALL ON FUNCTION lumi_checkout.save_magic_order(text,uuid,jsonb,jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION lumi_checkout.save_magic_order(text,uuid,jsonb,jsonb)
  TO lumi_checkout_app;
COMMIT;
