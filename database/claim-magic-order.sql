-- Called only by the authenticated server-to-server POS function. The row
-- lock and dispatch stamp prevent a retry from creating a second POS order.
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
    'ref',o.order_no,'qty',i.quantity,'total',o.total,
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
  JOIN public.order_items AS i ON i.order_id=o.id
  WHERE r.shop='1022143038' AND r.ref='order:'||p_ref AND r.entry->>'ref'=p_ref
    AND r.entry->'preview'='false'::jsonb AND NOT (r.entry ?| ARRAY['id','dispatchAt'])
    AND r.entry->'destination' ?& ARRAY['province_id','district_id','commune_id']
    AND o.status='new' AND o.payment_method='cod' AND o.payment_status='unpaid'
    AND o.currency='PHP' AND o.shipping_fee=0 AND i.product_slug='magic-blush'
    AND NOT i.stock_reserved AND i.quantity=(r.entry->>'qty')::int
    AND o.total=(r.entry->>'total')::numeric AND o.total=i.line_total
    AND ((i.quantity=1 AND o.total=549) OR (i.quantity=2 AND o.total=1000))
    AND NOT EXISTS (SELECT 1 FROM public.order_items other WHERE other.order_id=o.id AND other.id<>i.id)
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
