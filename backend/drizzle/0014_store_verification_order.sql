BEGIN;
CREATE SEQUENCE app.store_verification_order;
ALTER TABLE app.store_subscriptions ADD COLUMN verification_order bigint NOT NULL DEFAULT 0;
COMMIT;
