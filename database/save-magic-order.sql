-- Install as the schema owner after checkout.sql, checkout-role.sql and the
-- original shop migrations. Keep lumi_checkout outside the exposed schemas.
BEGIN;

CREATE OR REPLACE FUNCTION lumi_checkout.save_magic_order(
  p_shop text, p_owner uuid, p_entry jsonb, p_customer jsonb
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_ref text := p_entry->>'ref';
  v_qty int := CASE p_entry->'qty' WHEN '1'::jsonb THEN 1 WHEN '2'::jsonb THEN 2 END;
  v_total int := CASE v_qty WHEN 1 THEN 549 WHEN 2 THEN 1000 END;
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
  IF (
    v_qty IS NOT NULL AND p_entry->'total' = pg_catalog.to_jsonb(v_total)
    AND p_entry->'scale' IN ('1'::jsonb, '100'::jsonb)
    AND p_entry->'preview' = 'false'::jsonb
    AND v_ref ~ '^KL-[0-9A-F]{16}$'
    AND p_entry->>'when' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$'
    AND pg_catalog.jsonb_typeof(p_entry->'fingerprint') = 'string'
    AND p_entry->>'fingerprint' ~ '^[0-9a-f]{64}$'
    AND pg_catalog.jsonb_typeof(p_entry->'verification') = 'string'
    AND p_entry->>'verification' ~ '^[0-9a-f]{64}$'
    AND p_entry - ARRAY['ref','qty','total','scale','preview','when','fingerprint','verification'] = '{}'::jsonb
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
    NULLIF(pg_catalog.btrim(p_customer->>'landmark'), ''), 'Free shipping nationwide',
    v_total, 0, v_total, 'PHP', (p_entry->>'when')::timestamptz
  ) RETURNING id INTO v_order_id;

  -- Pancake handles stock. Do not reserve any of the legacy catalogue.
  INSERT INTO public.order_items (
    order_id, product_name, product_slug, unit_price, quantity, line_total, stock_reserved
  ) VALUES (
    v_order_id, 'Magic Blush Lip Balm', 'magic-blush', v_total::numeric / v_qty, v_qty, v_total, false
  );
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
