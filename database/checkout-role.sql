-- Run once, as the schema owner, after checkout.sql. Fail on a name collision.
-- Enable login with a new password only after checking privileges.
BEGIN;
CREATE ROLE lumi_checkout_app NOLOGIN NOINHERIT;
ALTER ROLE lumi_checkout_app SET search_path = pg_catalog, lumi_checkout;
ALTER ROLE lumi_checkout_app SET statement_timeout = '5s';
ALTER ROLE lumi_checkout_app SET idle_in_transaction_session_timeout = '15s';

REVOKE ALL ON SCHEMA lumi_checkout FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA lumi_checkout FROM PUBLIC;
GRANT USAGE ON SCHEMA lumi_checkout TO lumi_checkout_app;
GRANT SELECT, INSERT, UPDATE (entry)
  ON lumi_checkout.receipts TO lumi_checkout_app;
GRANT SELECT, INSERT, UPDATE (owner, expires), DELETE
  ON lumi_checkout.leases TO lumi_checkout_app;
GRANT SELECT, INSERT, UPDATE (hits), DELETE
  ON lumi_checkout.limits TO lumi_checkout_app;
COMMIT;
