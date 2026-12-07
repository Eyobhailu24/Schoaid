-- e-Scholar domain schema. Apply once after the Drizzle migration generated
-- from the Better Auth configuration creates public."user" with a text ID.
-- Use versioned migrations for subsequent changes.
BEGIN;

CREATE SCHEMA app;

CREATE TABLE app.roles (
    code text PRIMARY KEY CHECK (code ~ '^[a-z][a-z0-9_]*$'),
    name text NOT NULL CHECK (length(trim(name)) > 0),
    description text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.permissions (
    code text PRIMARY KEY,
    area text NOT NULL,
    label text NOT NULL,
    description text NOT NULL,
    delegable boolean NOT NULL DEFAULT true,
    UNIQUE (code, delegable)
);

CREATE TABLE app.role_permissions (
    role_code text NOT NULL REFERENCES app.roles(code) ON DELETE CASCADE CHECK (role_code <> 'admin'),
    permission_code text NOT NULL,
    delegable boolean GENERATED ALWAYS AS (true) STORED,
    PRIMARY KEY (role_code, permission_code),
    FOREIGN KEY (permission_code, delegable) REFERENCES app.permissions(code, delegable),
    CHECK (role_code <> 'customer' OR permission_code IN (
        'profile.manage_own', 'applications.manage_own', 'billing.manage_own'
    ))
);

-- All authenticated users inherit Customer. This table stores additional roles.
CREATE TABLE app.user_roles (
    user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    role_code text NOT NULL REFERENCES app.roles(code) CHECK (role_code <> 'customer'),
    assigned_by text REFERENCES public."user"(id) ON DELETE SET NULL,
    assigned_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, role_code)
);
CREATE INDEX user_roles_by_role ON app.user_roles (role_code, user_id);

CREATE TABLE app.permission_templates (
    code text PRIMARY KEY,
    name text NOT NULL,
    description text NOT NULL
);

CREATE TABLE app.template_permissions (
    template_code text NOT NULL REFERENCES app.permission_templates(code) ON DELETE CASCADE,
    permission_code text NOT NULL,
    delegable boolean GENERATED ALWAYS AS (true) STORED,
    PRIMARY KEY (template_code, permission_code),
    FOREIGN KEY (permission_code, delegable) REFERENCES app.permissions(code, delegable)
);

CREATE TABLE app.audit_log (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_user_id text REFERENCES public."user"(id) ON DELETE SET NULL,
    action text NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    details jsonb NOT NULL DEFAULT '{}',
    happened_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_by_target ON app.audit_log (target_type, target_id, happened_at DESC);

INSERT INTO app.roles (code, name, description) VALUES
    ('admin', 'Admin', 'Full platform administration'),
    ('customer', 'Customer', 'Personal student workspace and checkout');

INSERT INTO app.permissions (code, area, label, description, delegable) VALUES
    ('profile.manage_own', 'Personal workspace', 'Manage own profile', 'Update the signed-in user’s preferences and matching profile.', true),
    ('applications.manage_own', 'Personal workspace', 'Manage own applications', 'Save opportunities and update the signed-in user’s application tasks.', true),
    ('billing.manage_own', 'Personal workspace', 'Manage own billing', 'Start checkout, submit proof and view the signed-in user’s billing history.', true),
    ('staff.enter', 'Dashboard', 'Open staff dashboard', 'Access the staff dashboard shell. Each module has its own permissions.', true),
    ('catalog.read_drafts', 'Content', 'View drafts', 'Read unpublished scholarships and guides.', true),
    ('catalog.edit_drafts', 'Content', 'Edit drafts', 'Create or revise drafts and edit their translations and sources.', true),
    ('catalog.publish', 'Content', 'Publish or archive content', 'Publish reviewed scholarships and guides or archive published pages.', true),
    ('payments.queue.read', 'Payments', 'View payment review queue', 'View minimum payment and customer information needed to triage claims.', true),
    ('payments.proof.read', 'Payments', 'View payment proof', 'Open receipt files or transaction details for a queued claim.', true),
    ('payments.proof.decide', 'Payments', 'Decide payment claims', 'Approve against a merchant record, reject, or request clearer proof.', true),
    ('users.support_read', 'Users', 'View support account summary', 'See account status and identifiers used for customer support.', true),
    ('roles.manage', 'Access control', 'Manage roles and templates', 'Create roles and edit templates and role permissions.', false),
    ('roles.assign', 'Access control', 'Assign or remove staff roles', 'Grant or revoke staff or administrator roles.', false),
    ('payments.refund', 'Payments', 'Refund payments', 'Request provider refunds or record a confirmed manual refund.', false),
    ('billing.manage_plans', 'Payments', 'Manage plans and prices', 'Publish or retire billing plans and regional prices.', false),
    ('audit.read', 'Security', 'View audit history', 'View platform audit records.', false);

INSERT INTO app.role_permissions (role_code, permission_code) VALUES
    ('customer', 'profile.manage_own'),
    ('customer', 'applications.manage_own'),
    ('customer', 'billing.manage_own');

INSERT INTO app.permission_templates (code, name, description) VALUES
    ('payment_reviewer', 'Payment Reviewer', 'Review, approve or reject proof of payment and request a clearer receipt.'),
    ('payment_triage', 'Payment Triage', 'View the payment queue and inspect submitted evidence.'),
    ('content_editor', 'Content Editor', 'Draft and translate scholarships and guides.'),
    ('content_publisher', 'Content Publisher', 'Edit, publish and archive reviewed content.'),
    ('customer_support', 'Customer Support', 'View limited account information for support.');

INSERT INTO app.template_permissions (template_code, permission_code) VALUES
    ('payment_reviewer', 'staff.enter'),
    ('payment_reviewer', 'payments.queue.read'),
    ('payment_reviewer', 'payments.proof.read'),
    ('payment_reviewer', 'payments.proof.decide'),
    ('payment_triage', 'staff.enter'),
    ('payment_triage', 'payments.queue.read'),
    ('payment_triage', 'payments.proof.read'),
    ('content_editor', 'staff.enter'),
    ('content_editor', 'catalog.read_drafts'),
    ('content_editor', 'catalog.edit_drafts'),
    ('content_publisher', 'staff.enter'),
    ('content_publisher', 'catalog.read_drafts'),
    ('content_publisher', 'catalog.edit_drafts'),
    ('content_publisher', 'catalog.publish'),
    ('customer_support', 'staff.enter'),
    ('customer_support', 'users.support_read');

CREATE FUNCTION app.has_permission(subject_id text, requested_permission text)
RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public."user" AS u
        JOIN app.permissions AS p ON p.code = requested_permission
        WHERE u.id = subject_id AND (
            EXISTS (SELECT 1 FROM app.user_roles AS ur WHERE ur.user_id = u.id AND ur.role_code = 'admin')
            OR EXISTS (
                SELECT 1 FROM app.role_permissions AS rp
                WHERE rp.permission_code = p.code AND (
                    rp.role_code = 'customer' OR EXISTS (
                        SELECT 1 FROM app.user_roles AS ur
                        WHERE ur.user_id = u.id AND ur.role_code = rp.role_code
                    )
                )
            )
        )
    );
$$;

CREATE DOMAIN app.country_code AS text CHECK (VALUE ~ '^[A-Z]{2}$');
CREATE DOMAIN app.currency_code AS text CHECK (VALUE ~ '^[A-Z]{3}$');

CREATE TABLE app.student_profiles (
    user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
    locale text NOT NULL DEFAULT 'en',
    time_zone text NOT NULL DEFAULT 'UTC',
    residence_country app.country_code,
    education_level text,
    field_codes text[] NOT NULL DEFAULT '{}',
    target_degree_levels text[] NOT NULL DEFAULT '{}',
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.student_citizenships (
    user_id text NOT NULL REFERENCES app.student_profiles(user_id) ON DELETE CASCADE,
    country app.country_code NOT NULL,
    PRIMARY KEY (user_id, country)
);

CREATE TABLE app.student_test_results (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES app.student_profiles(user_id) ON DELETE CASCADE,
    test_code text NOT NULL,
    score numeric(8,2) NOT NULL CHECK (score >= 0),
    taken_on date
);

CREATE TABLE app.scholarships (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE,
    provider_name text NOT NULL,
    destination_country app.country_code NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.scholarship_cycles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    scholarship_id uuid NOT NULL REFERENCES app.scholarships(id),
    cycle_key text NOT NULL,
    state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published', 'archived')),
    funding_type text NOT NULL CHECK (funding_type IN ('full', 'partial', 'unknown')),
    degree_levels text[] NOT NULL DEFAULT '{}',
    field_codes text[] NOT NULL DEFAULT '{}',
    official_url text NOT NULL CHECK (official_url ~ '^https://'),
    application_url text CHECK (application_url ~ '^https://'),
    published_at timestamptz,
    UNIQUE (scholarship_id, cycle_key)
);
CREATE INDEX scholarship_cycles_filters ON app.scholarship_cycles (state, funding_type);
CREATE INDEX scholarship_cycles_degree ON app.scholarship_cycles USING gin (degree_levels);
CREATE INDEX scholarship_cycles_fields ON app.scholarship_cycles USING gin (field_codes);

CREATE TABLE app.cycle_translations (
    cycle_id uuid NOT NULL REFERENCES app.scholarship_cycles(id) ON DELETE CASCADE,
    locale text NOT NULL,
    title text NOT NULL,
    summary text NOT NULL,
    funding_details text NOT NULL,
    PRIMARY KEY (cycle_id, locale)
);

CREATE TABLE app.cycle_sources (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cycle_id uuid NOT NULL REFERENCES app.scholarship_cycles(id) ON DELETE CASCADE,
    url text NOT NULL CHECK (url ~ '^https://'),
    label text NOT NULL,
    verified_at timestamptz,
    verified_by text REFERENCES public."user"(id) ON DELETE SET NULL,
    UNIQUE (id, cycle_id),
    UNIQUE (cycle_id, url)
);

CREATE TABLE app.cycle_deadlines (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cycle_id uuid NOT NULL REFERENCES app.scholarship_cycles(id) ON DELETE CASCADE,
    source_id uuid NOT NULL,
    kind text NOT NULL CHECK (kind IN ('nomination', 'admission', 'funding', 'other')),
    source_date date NOT NULL,
    source_time_zone text,
    closes_at timestamptz,
    CHECK (closes_at IS NULL OR source_time_zone IS NOT NULL),
    FOREIGN KEY (source_id, cycle_id) REFERENCES app.cycle_sources(id, cycle_id)
);
CREATE INDEX cycle_deadlines_by_date ON app.cycle_deadlines (source_date, cycle_id);

CREATE TABLE app.eligibility_rules (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cycle_id uuid NOT NULL REFERENCES app.scholarship_cycles(id) ON DELETE CASCADE,
    source_id uuid NOT NULL,
    rule_type text NOT NULL,
    definition jsonb NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
    FOREIGN KEY (source_id, cycle_id) REFERENCES app.cycle_sources(id, cycle_id)
);

CREATE TABLE app.guides (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE,
    cycle_id uuid REFERENCES app.scholarship_cycles(id),
    kind text NOT NULL CHECK (kind IN ('application', 'documents', 'study_visa', 'general')),
    destination_country app.country_code
);

CREATE TABLE app.guide_revisions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    guide_id uuid NOT NULL REFERENCES app.guides(id),
    locale text NOT NULL,
    revision integer NOT NULL CHECK (revision > 0),
    title text NOT NULL,
    source_urls text[] NOT NULL DEFAULT '{}',
    state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published', 'archived')),
    verified_at timestamptz,
    UNIQUE (guide_id, locale, revision)
);
CREATE UNIQUE INDEX one_current_guide_revision ON app.guide_revisions (guide_id, locale)
    WHERE state = 'published';

CREATE TABLE app.guide_steps (
    revision_id uuid NOT NULL REFERENCES app.guide_revisions(id) ON DELETE CASCADE,
    step_key text NOT NULL,
    position integer NOT NULL CHECK (position > 0),
    title text NOT NULL,
    instructions text NOT NULL,
    field_label text,
    example_answer text,
    action_url text CHECK (action_url ~ '^https://'),
    PRIMARY KEY (revision_id, step_key),
    UNIQUE (revision_id, position)
);

CREATE TABLE app.saved_scholarships (
    user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    cycle_id uuid NOT NULL REFERENCES app.scholarship_cycles(id),
    saved_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, cycle_id)
);

CREATE TABLE app.applications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    cycle_id uuid NOT NULL REFERENCES app.scholarship_cycles(id),
    guide_revision_id uuid REFERENCES app.guide_revisions(id),
    status text NOT NULL DEFAULT 'planning'
        CHECK (status IN ('planning', 'in_progress', 'submitted', 'accepted', 'declined', 'withdrawn')),
    notes text NOT NULL DEFAULT '',
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, cycle_id)
);

CREATE TABLE app.application_tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id uuid NOT NULL REFERENCES app.applications(id) ON DELETE CASCADE,
    step_key text,
    title text NOT NULL,
    task_type text NOT NULL DEFAULT 'action' CHECK (task_type IN ('action', 'document')),
    due_at timestamptz,
    completed_at timestamptz,
    UNIQUE (application_id, step_key)
);

CREATE TABLE app.notification_preferences (
    user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    channel text NOT NULL CHECK (channel IN ('email', 'push', 'telegram')),
    purpose text NOT NULL,
    enabled boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, channel, purpose)
);

CREATE TABLE app.files (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    uploaded_by text REFERENCES public."user"(id) ON DELETE SET NULL,
    storage_provider text NOT NULL CHECK (storage_provider IN ('aws_s3', 'cloudflare_r2')),
    bucket text NOT NULL,
    object_key text NOT NULL,
    purpose text NOT NULL CHECK (purpose IN ('payment_proof', 'application_document', 'public_media')),
    content_type text NOT NULL,
    size_bytes bigint CHECK (size_bytes > 0),
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'scanning', 'ready', 'rejected', 'deleted')),
    expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (storage_provider, bucket, object_key)
);

CREATE TABLE app.guide_step_media (
    revision_id uuid NOT NULL,
    step_key text NOT NULL,
    file_id uuid NOT NULL REFERENCES app.files(id),
    position integer NOT NULL CHECK (position > 0),
    alt_text text NOT NULL,
    PRIMARY KEY (revision_id, step_key, position),
    FOREIGN KEY (revision_id, step_key) REFERENCES app.guide_steps(revision_id, step_key) ON DELETE CASCADE
);

CREATE TABLE app.plans (
    code text PRIMARY KEY,
    name text NOT NULL
);

CREATE TABLE app.plan_features (
    plan_code text NOT NULL REFERENCES app.plans(code),
    feature_code text NOT NULL,
    PRIMARY KEY (plan_code, feature_code)
);

CREATE TABLE app.merchant_accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    provider text NOT NULL CHECK (provider IN ('telebirr', 'stripe')),
    environment text NOT NULL CHECK (environment IN ('test', 'live')),
    account_key text NOT NULL,
    enabled boolean NOT NULL DEFAULT false,
    UNIQUE (provider, environment, account_key),
    UNIQUE (id, provider)
);

CREATE TABLE app.plan_prices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_code text NOT NULL REFERENCES app.plans(code),
    merchant_account_id uuid NOT NULL,
    provider text NOT NULL,
    market_country app.country_code,
    currency app.currency_code NOT NULL,
    amount_minor bigint NOT NULL CHECK (amount_minor > 0),
    period_months integer NOT NULL CHECK (period_months > 0),
    billing_type text NOT NULL CHECK (billing_type IN ('prepaid', 'recurring')),
    provider_price_ref text,
    active boolean NOT NULL DEFAULT true,
    CHECK (
        (provider = 'telebirr' AND market_country IS NOT NULL AND market_country = 'ET'
            AND currency = 'ETB' AND billing_type = 'prepaid' AND provider_price_ref IS NULL)
        OR (provider = 'stripe' AND billing_type = 'recurring' AND provider_price_ref IS NOT NULL)
    ),
    FOREIGN KEY (merchant_account_id, provider) REFERENCES app.merchant_accounts(id, provider),
    UNIQUE (merchant_account_id, provider_price_ref),
    UNIQUE (id, merchant_account_id, provider, plan_code, amount_minor, currency, period_months)
);
CREATE UNIQUE INDEX one_active_price_per_market ON app.plan_prices
    (plan_code, merchant_account_id, market_country, currency, period_months)
    NULLS NOT DISTINCT WHERE active;

-- Stripe recurring billing tables are generated and managed by Better Auth.
-- Orders here represent one-time Telebirr purchases.
CREATE TABLE app.payment_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id text NOT NULL REFERENCES public."user"(id),
    price_id uuid NOT NULL,
    plan_code text NOT NULL,
    merchant_account_id uuid NOT NULL,
    provider text NOT NULL DEFAULT 'telebirr' CHECK (provider = 'telebirr'),
    order_ref text NOT NULL UNIQUE,
    checkout_key text NOT NULL,
    expected_amount_minor bigint NOT NULL CHECK (expected_amount_minor > 0),
    currency app.currency_code NOT NULL CHECK (currency = 'ETB'),
    period_months integer NOT NULL CHECK (period_months > 0),
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'expired', 'cancelled', 'refunded')),
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (price_id, merchant_account_id, provider, plan_code, expected_amount_minor, currency, period_months)
        REFERENCES app.plan_prices(id, merchant_account_id, provider, plan_code, amount_minor, currency, period_months),
    UNIQUE (customer_id, checkout_key),
    UNIQUE (id, merchant_account_id),
    UNIQUE (id, expected_amount_minor, currency),
    UNIQUE (id, customer_id, plan_code)
);

CREATE TABLE app.payment_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL,
    merchant_account_id uuid NOT NULL,
    channel text NOT NULL CHECK (channel IN ('direct', 'manual')),
    merchant_order_ref text,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'failed', 'verified', 'requires_reconciliation')),
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (order_id, merchant_account_id) REFERENCES app.payment_orders(id, merchant_account_id),
    CHECK (channel = 'manual' OR merchant_order_ref IS NOT NULL),
    UNIQUE (merchant_account_id, merchant_order_ref),
    UNIQUE (id, order_id, channel)
);

CREATE TABLE app.payment_proofs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id uuid NOT NULL,
    order_id uuid NOT NULL,
    channel text NOT NULL DEFAULT 'manual' CHECK (channel = 'manual'),
    submitted_ref text,
    file_id uuid UNIQUE REFERENCES app.files(id),
    extracted_fields jsonb,
    review_reason text,
    status text NOT NULL DEFAULT 'submitted'
        CHECK (status IN ('submitted', 'auto_check', 'needs_review', 'needs_new_proof', 'approved', 'rejected')),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (file_id IS NOT NULL OR nullif(trim(submitted_ref), '') IS NOT NULL),
    FOREIGN KEY (attempt_id, order_id, channel) REFERENCES app.payment_attempts(id, order_id, channel),
    UNIQUE (id, attempt_id)
);
CREATE INDEX payment_proofs_review_queue ON app.payment_proofs (status, created_at)
    WHERE status IN ('needs_review', 'needs_new_proof');

CREATE TABLE app.payment_review_decisions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    proof_id uuid NOT NULL REFERENCES app.payment_proofs(id),
    reviewer_id text NOT NULL REFERENCES public."user"(id),
    decision text NOT NULL CHECK (decision IN ('approve', 'reject', 'request_new_proof')),
    reason_code text NOT NULL,
    note text,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Only verified merchant data belongs here. A receipt submission never
-- reserves a transaction reference or creates access.
CREATE TABLE app.payment_settlements (
    order_id uuid PRIMARY KEY,
    attempt_id uuid NOT NULL,
    merchant_account_id uuid NOT NULL,
    channel text NOT NULL CHECK (channel IN ('direct', 'manual')),
    proof_id uuid,
    official_transaction_ref text NOT NULL CHECK (length(trim(official_transaction_ref)) > 0),
    verified_via text NOT NULL CHECK (verified_via IN ('provider_api', 'merchant_statement')),
    evidence_ref text NOT NULL,
    verified_by text REFERENCES public."user"(id),
    amount_minor bigint NOT NULL,
    currency app.currency_code NOT NULL,
    paid_at timestamptz NOT NULL,
    verified_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((channel = 'manual') = (proof_id IS NOT NULL)),
    CHECK (verified_via <> 'merchant_statement' OR (channel = 'manual' AND verified_by IS NOT NULL)),
    FOREIGN KEY (order_id, merchant_account_id) REFERENCES app.payment_orders(id, merchant_account_id),
    FOREIGN KEY (order_id, amount_minor, currency)
        REFERENCES app.payment_orders(id, expected_amount_minor, currency),
    FOREIGN KEY (attempt_id, order_id, channel) REFERENCES app.payment_attempts(id, order_id, channel),
    FOREIGN KEY (proof_id, attempt_id) REFERENCES app.payment_proofs(id, attempt_id),
    UNIQUE (merchant_account_id, official_transaction_ref)
);

-- One record per provider notification using the external ID or a stable
-- provider-specific fingerprint. Keep payloads with sensitive data out of logs.
CREATE TABLE app.billing_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    merchant_account_id uuid NOT NULL REFERENCES app.merchant_accounts(id),
    provider_event_key text NOT NULL,
    event_type text NOT NULL,
    provider_object_ref text NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),
    processed_at timestamptz,
    UNIQUE (merchant_account_id, provider_event_key)
);

CREATE TABLE app.plan_access_grants (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES public."user"(id),
    plan_code text NOT NULL REFERENCES app.plans(code),
    telebirr_order_id uuid UNIQUE REFERENCES app.payment_settlements(order_id),
    stripe_account_id uuid,
    stripe_provider text GENERATED ALWAYS AS ('stripe') STORED,
    stripe_subscription_ref text,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    revoked_at timestamptz,
    CHECK (ends_at > starts_at),
    CHECK (
        (telebirr_order_id IS NOT NULL AND stripe_account_id IS NULL AND stripe_subscription_ref IS NULL)
        OR (telebirr_order_id IS NULL AND stripe_account_id IS NOT NULL AND stripe_subscription_ref IS NOT NULL)
    ),
    FOREIGN KEY (telebirr_order_id, user_id, plan_code) REFERENCES app.payment_orders(id, customer_id, plan_code),
    FOREIGN KEY (stripe_account_id, stripe_provider) REFERENCES app.merchant_accounts(id, provider),
    UNIQUE (stripe_account_id, stripe_subscription_ref)
);
CREATE INDEX current_plan_access ON app.plan_access_grants (user_id, plan_code, ends_at)
    WHERE revoked_at IS NULL;

CREATE TABLE app.outbox_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind text NOT NULL,
    idempotency_key text NOT NULL UNIQUE,
    payload jsonb NOT NULL,
    run_at timestamptz NOT NULL DEFAULT now(),
    lease_expires_at timestamptz,
    attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    completed_at timestamptz
);
CREATE INDEX scheduled_jobs ON app.outbox_jobs (run_at) WHERE completed_at IS NULL;

COMMIT;
