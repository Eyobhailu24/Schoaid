BEGIN;
CREATE TABLE app.store_accounts (
 user_id text PRIMARY KEY REFERENCES public."user"(id),
 account_token uuid NOT NULL UNIQUE,
 google_account_id text NOT NULL UNIQUE
);
CREATE TABLE app.store_subscriptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id text NOT NULL REFERENCES public."user"(id),
 provider text NOT NULL CHECK(provider IN('apple','google')),
 environment text NOT NULL CHECK(environment IN('sandbox','production')),
 reference_hash text NOT NULL,
 reference_encrypted text NOT NULL,
 product_id text NOT NULL,
 plan_code text NOT NULL REFERENCES app.plans(code),
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL,
 active boolean NOT NULL,
 auto_renew boolean NOT NULL DEFAULT false,
 checked_at timestamptz NOT NULL DEFAULT now(),
 next_check_at timestamptz NOT NULL DEFAULT now()+interval '5 minutes',
 UNIQUE(provider,environment,reference_hash),
 UNIQUE(id,user_id),
 CHECK(ends_at>starts_at)
);
CREATE INDEX store_subscription_refresh ON app.store_subscriptions(next_check_at) WHERE ends_at>starts_at;
ALTER TABLE app.plan_access_grants ADD COLUMN store_subscription_id uuid;
ALTER TABLE app.plan_access_grants ADD CONSTRAINT store_grant_owner FOREIGN KEY(store_subscription_id,user_id) REFERENCES app.store_subscriptions(id,user_id);
CREATE UNIQUE INDEX store_grant_period ON app.plan_access_grants(store_subscription_id,starts_at);
DO $$DECLARE item record;BEGIN
 FOR item IN SELECT conname FROM pg_constraint WHERE conrelid='app.plan_access_grants'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%telebirr_order_id%'
 LOOP EXECUTE format('ALTER TABLE app.plan_access_grants DROP CONSTRAINT %I',item.conname); END LOOP;
END$$;
ALTER TABLE app.plan_access_grants ADD CONSTRAINT plan_grant_source CHECK(
 (telebirr_order_id IS NOT NULL AND stripe_account_id IS NULL AND stripe_subscription_ref IS NULL AND store_subscription_id IS NULL)
 OR(telebirr_order_id IS NULL AND stripe_account_id IS NOT NULL AND stripe_subscription_ref IS NOT NULL AND store_subscription_id IS NULL)
 OR(telebirr_order_id IS NULL AND stripe_account_id IS NULL AND stripe_subscription_ref IS NULL AND store_subscription_id IS NOT NULL)
);
COMMIT;
