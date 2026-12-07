ALTER TABLE public."user" ADD COLUMN "stripeCustomerId" text;
CREATE TABLE public.subscription (
    id text PRIMARY KEY,
    plan text NOT NULL,
    "referenceId" text NOT NULL,
    "stripeCustomerId" text,
    "stripeSubscriptionId" text,
    status text,
    "periodStart" timestamptz,
    "periodEnd" timestamptz,
    "trialStart" timestamptz,
    "trialEnd" timestamptz,
    "cancelAtPeriodEnd" boolean DEFAULT false,
    "cancelAt" timestamptz,
    "canceledAt" timestamptz,
    "endedAt" timestamptz,
    seats integer,
    "billingInterval" text,
    "stripeScheduleId" text
);
CREATE INDEX subscription_account_idx ON public.subscription ("referenceId", status);
CREATE TABLE app.telegram_flows (
    token_hash text PRIMARY KEY,
    verifier text,
    subject text,
    display_name text,
    local_user_id text REFERENCES public."user"(id),
    locale text NOT NULL CHECK (locale IN ('en','am')),
    email text,
    code_hash text,
    last_sent_at timestamptz,
    attempts integer NOT NULL DEFAULT 0,
    expires_at timestamptz NOT NULL
);
ALTER TABLE app.payment_attempts ADD COLUMN checkout_url text;

CREATE TABLE app.help_articles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text UNIQUE NOT NULL
);
CREATE TABLE app.help_article_revisions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id uuid NOT NULL REFERENCES app.help_articles(id),
    locale text NOT NULL CHECK (locale IN ('en','am')),
    revision integer NOT NULL,
    title text NOT NULL,
    answer text NOT NULL,
    keywords text NOT NULL DEFAULT '',
    state text NOT NULL CHECK (state IN ('draft','published','archived')),
    published_at timestamptz,
    UNIQUE (article_id,locale,revision)
);
CREATE UNIQUE INDEX help_current ON app.help_article_revisions (article_id,locale) WHERE state = 'published';
CREATE INDEX help_search_idx ON app.help_article_revisions USING gin (to_tsvector('simple',title || ' ' || keywords || ' ' || answer)) WHERE state = 'published';
CREATE TABLE app.chat_limits (
    bucket_key text PRIMARY KEY,
    hits integer NOT NULL,
    expires_at timestamptz NOT NULL
);

CREATE TABLE app.review_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES public."user"(id),
    assigned_to text REFERENCES public."user"(id),
    kind text NOT NULL CHECK (kind IN ('document','essay')),
    notes text NOT NULL,
    status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','in_review','completed')),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_by_owner ON app.review_requests (user_id,created_at DESC);
CREATE TABLE app.review_request_files (
    request_id uuid NOT NULL REFERENCES app.review_requests(id) ON DELETE CASCADE,
    file_id uuid NOT NULL UNIQUE REFERENCES app.files(id),
    PRIMARY KEY (request_id,file_id)
);
CREATE TABLE app.review_feedback (
    request_id uuid PRIMARY KEY REFERENCES app.review_requests(id),
    reviewer_id text NOT NULL REFERENCES public."user"(id),
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app.files DROP CONSTRAINT files_purpose_check;
ALTER TABLE app.files ADD CONSTRAINT files_purpose_check CHECK (purpose IN ('payment_proof','application_document','premium_review','public_media'));
ALTER TABLE app.files ADD COLUMN sha256 text;
ALTER TABLE app.files ADD COLUMN scan_reason text;
ALTER TABLE app.guides ADD COLUMN access_level text NOT NULL DEFAULT 'free' CHECK (access_level IN ('free','premium'));

CREATE TABLE app.discovery_sources (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    label text NOT NULL,
    url text UNIQUE NOT NULL CHECK (url ~ '^https://'),
    enabled boolean NOT NULL DEFAULT true,
    last_digest text,
    checked_at timestamptz,
    last_error text,
    cycle_id uuid REFERENCES app.scholarship_cycles(id)
);
CREATE TABLE app.discovery_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    period_start date NOT NULL UNIQUE,
    status text NOT NULL CHECK (status IN ('running','completed','failed')),
    checked integer NOT NULL DEFAULT 0,
    errors integer NOT NULL DEFAULT 0,
    started_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz
);
CREATE TABLE app.discovery_candidates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id uuid NOT NULL REFERENCES app.discovery_sources(id),
    run_id uuid NOT NULL REFERENCES app.discovery_runs(id),
    link_url text NOT NULL CHECK (link_url ~ '^https://'),
    title text NOT NULL,
    evidence text NOT NULL,
    digest text NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','dismissed')),
    reviewed_by text REFERENCES public."user"(id),
    reviewed_at timestamptz,
    draft_id uuid REFERENCES app.scholarship_cycles(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (source_id,digest)
);
CREATE INDEX discovery_queue_idx ON app.discovery_candidates (status,created_at DESC);

INSERT INTO app.permissions (code,area,label,description) VALUES
    ('reviews.queue.read','Reviews','View review queue','See submitted review requests.'),
    ('reviews.files.read','Reviews','Open review files','Open scanned documents or essays.'),
    ('reviews.respond','Reviews','Send review feedback','Complete an assigned review with written feedback.');
INSERT INTO app.permission_templates (code,name,description)
VALUES ('premium_reviewer','Document & Essay Reviewer','Review private student submissions and send feedback.');
INSERT INTO app.template_permissions (template_code,permission_code) VALUES
    ('premium_reviewer','staff.enter'),('premium_reviewer','reviews.queue.read'),
    ('premium_reviewer','reviews.files.read'),('premium_reviewer','reviews.respond');

INSERT INTO app.plans (code,name) VALUES ('premium','e-Scholar Premium') ON CONFLICT DO NOTHING;
INSERT INTO app.plan_features (plan_code,feature_code) VALUES
    ('premium','premium_guides'),('premium','document_reviews'),('premium','essay_reviews') ON CONFLICT DO NOTHING;
