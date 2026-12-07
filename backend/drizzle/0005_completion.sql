ALTER TABLE app.scholarship_cycles ADD COLUMN revision integer NOT NULL DEFAULT 1;
CREATE TABLE app.catalog_edits (
 cycle_id uuid PRIMARY KEY REFERENCES app.scholarship_cycles(id),
 base_revision integer NOT NULL, input jsonb NOT NULL, actor_id text REFERENCES public."user"(id),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.catalog_revisions (
 cycle_id uuid NOT NULL REFERENCES app.scholarship_cycles(id), revision integer NOT NULL,
 snapshot jsonb NOT NULL, actor_id text REFERENCES public."user"(id), created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(cycle_id,revision)
);
ALTER TABLE app.applications ADD COLUMN requirements_snapshot jsonb NOT NULL DEFAULT '{}';
UPDATE app.applications a SET requirements_snapshot=jsonb_build_object(
 'revision',c.revision,'officialUrl',c.official_url,'degrees',c.degree_levels,
 'rules',COALESCE((SELECT jsonb_agg(jsonb_build_object('type',rule_type,'definition',definition)) FROM app.eligibility_rules WHERE cycle_id=c.id),'[]'::jsonb))
 FROM app.scholarship_cycles c WHERE c.id=a.cycle_id;
CREATE TABLE app.content_drafts (
 kind text NOT NULL CHECK(kind IN ('guide','help')), slug text NOT NULL, locale text NOT NULL CHECK(locale IN ('en','am')),
 input jsonb NOT NULL, actor_id text REFERENCES public."user"(id), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(kind,slug,locale)
);
CREATE TABLE app.help_chunks (
 revision_id uuid NOT NULL REFERENCES app.help_article_revisions(id) ON DELETE CASCADE,
 position integer NOT NULL, title text NOT NULL, passage text NOT NULL, keywords text NOT NULL, locale text NOT NULL,
 PRIMARY KEY(revision_id,position)
);
CREATE INDEX help_chunk_search ON app.help_chunks USING gin(to_tsvector('simple',title||' '||keywords||' '||passage));
INSERT INTO app.help_chunks SELECT id,1,title,answer,keywords,locale FROM app.help_article_revisions WHERE state='published';
ALTER TABLE app.discovery_sources ADD COLUMN failures integer NOT NULL DEFAULT 0;
ALTER TABLE app.discovery_sources ADD COLUMN next_retry_at timestamptz;
ALTER TABLE app.discovery_candidates ADD COLUMN proposed jsonb NOT NULL DEFAULT '{}';
CREATE TABLE app.product_settings (
 key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO app.product_settings VALUES ('premium_reviews','{"document":2,"essay":2}',now());
ALTER TABLE app.review_requests ADD COLUMN access_grant_id uuid REFERENCES app.plan_access_grants(id);
CREATE TABLE app.regional_prices (
 code text PRIMARY KEY CHECK(code ~ '^[a-z][a-z0-9_-]{1,39}$'),
 market text CHECK(market ~ '^[A-Z]{2}$'), currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
 provider text NOT NULL CHECK(provider IN ('stripe','telebirr')), amount bigint NOT NULL CHECK(amount>0),
 months integer NOT NULL CHECK(months BETWEEN 1 AND 24), provider_ref text, active boolean NOT NULL DEFAULT true,
 CHECK((provider='stripe' AND provider_ref ~ '^price_') OR (provider='telebirr' AND currency='ETB' AND market='ET' AND provider_ref IS NULL))
);
CREATE TABLE app.payment_adjustments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid REFERENCES app.payment_orders(id),
 stripe_ref text, user_id text NOT NULL REFERENCES public."user"(id), kind text NOT NULL CHECK(kind IN ('refund','reversal','dispute','dispute_won')),
 reference text NOT NULL, amount bigint NOT NULL CHECK(amount>0), currency text NOT NULL,
 note text NOT NULL, actor_id text REFERENCES public."user"(id), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(reference),CHECK(order_id IS NOT NULL OR stripe_ref IS NOT NULL)
);
CREATE TABLE app.payment_reconciliation (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES app.payment_orders(id),
 reference text NOT NULL UNIQUE, amount bigint NOT NULL CHECK(amount>0), reason text NOT NULL,
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved')),
 resolution text, resolved_by text REFERENCES public."user"(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.account_closure_requests (
 user_id text PRIMARY KEY REFERENCES public."user"(id), requested_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz
);

ALTER TABLE app.guides ADD COLUMN archived boolean NOT NULL DEFAULT false;
