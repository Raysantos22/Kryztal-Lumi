-- Install after save-magic-order.sql. Only the authenticated server-to-server
-- POS function can claim. The row lock and stamp prevent duplicate dispatch.
BEGIN;
CREATE OR REPLACE FUNCTION public.lumi_claim_magic_order(p_ref text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $claim$
DECLARE
  saved jsonb;
BEGIN
  IF p_ref IS NULL OR p_ref !~ '^KL-[0-9A-F]{16}$' THEN RETURN NULL; END IF;
  SELECT jsonb_build_object(
    'ref',o.order_no,'qty',p.qty,'blush',p.blush,'gloss',p.gloss,'total',o.total,
    'customer',jsonb_build_object(
      'name',o.customer_name,'phone',o.customer_phone,
      'address_line',o.address_line,'landmark',coalesce(o.landmark,''),
      'province',o.province,'city',o.city,'barangay',o.barangay,
      'province_id',r.entry#>>'{destination,province_id}',
      'district_id',r.entry#>>'{destination,district_id}',
      'commune_id',r.entry#>>'{destination,commune_id}'
    )
  ) INTO saved
  FROM lumi_checkout.receipts AS r
  JOIN public.orders AS o ON o.order_no=p_ref
  CROSS JOIN LATERAL lumi_checkout.magic_order_prices(r.entry) AS p
  WHERE r.shop='1022143038' AND r.ref='order:'||p_ref AND r.entry->>'ref'=p_ref
    AND r.entry->'preview'='false'::jsonb AND NOT (r.entry ?| ARRAY['id','dispatchAt'])
    AND r.entry->'destination' ?& ARRAY['province_id','district_id','commune_id']
    AND o.status='new' AND o.payment_method='cod' AND o.payment_status='unpaid'
    AND o.currency='PHP' AND o.subtotal=p.subtotal AND o.shipping_fee=p.shipping_fee AND o.total=p.total
    -- Exactly one matching line per purchased SKU. A duplicate, extra SKU,
    -- missing line or price change must not consume the dispatch stamp.
    AND (
      SELECT count(*) = (p.blush > 0)::int + (p.gloss > 0)::int
         AND bool_and(NOT i.stock_reserved AND i.unit_price * i.quantity = i.line_total)
         AND count(*) FILTER (WHERE i.product_slug='magic-blush' AND i.product_name='Magic Blush Lip Balm'
                             AND i.quantity=p.blush AND i.line_total=p.blush_total) = (p.blush > 0)::int
         AND count(*) FILTER (WHERE i.product_slug='magic-lip-gloss' AND i.product_name='Magic Lip Gloss'
                             AND i.quantity=p.gloss AND i.line_total=p.gloss_total) = (p.gloss > 0)::int
      FROM public.order_items AS i WHERE i.order_id=o.id
    )
  FOR UPDATE OF r;
  IF saved IS NULL THEN RETURN NULL; END IF;
  UPDATE lumi_checkout.receipts
    SET entry=entry || jsonb_build_object('dispatchAt',clock_timestamp())
    WHERE shop='1022143038' AND ref='order:'||p_ref AND NOT (entry ?| ARRAY['id','dispatchAt']);
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN saved;
END
$claim$;
REVOKE ALL ON FUNCTION public.lumi_claim_magic_order(text) FROM PUBLIC, anon, authenticated, lumi_checkout_app;
GRANT EXECUTE ON FUNCTION public.lumi_claim_magic_order(text) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
