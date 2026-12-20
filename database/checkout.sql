-- Run once as a trusted PostgreSQL role. Keep this schema out of the Supabase Data API.
BEGIN;
CREATE SCHEMA IF NOT EXISTS lumi_checkout;
REVOKE ALL ON SCHEMA lumi_checkout FROM PUBLIC;
CREATE TABLE IF NOT EXISTS lumi_checkout.receipts (
  shop text NOT NULL, ref text NOT NULL, entry jsonb NOT NULL, PRIMARY KEY (shop,ref)
);
CREATE TABLE IF NOT EXISTS lumi_checkout.leases (
  shop text PRIMARY KEY, owner uuid NOT NULL, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS lumi_checkout.limits (
  token text PRIMARY KEY, hits integer NOT NULL, expires timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS limits_expiration ON lumi_checkout.limits(expires);
REVOKE ALL ON ALL TABLES IN SCHEMA lumi_checkout FROM PUBLIC;
COMMIT;
