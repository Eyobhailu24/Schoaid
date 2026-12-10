# Schoaid architecture

Schoaid helps students find scholarships, understand each provider's application process, and track the work needed to submit. The website and mobile app share accounts, scholarship content, application progress, and paid access. Students submit through the scholarship provider's official portal.

Launch the website first in English and Amharic. Prioritize Ethiopian students applying abroad at all degree levels, while supporting international applicants through country-neutral accounts and eligibility rules. Seed up to 20 scholarships from official sources. Label application cycles from verified dates and status, and show closed or unconfirmed cycles separately from open opportunities.

Listings, eligibility information, official application links, and basic application tracking are free. Premium includes detailed guides, templates, and personal document and essay reviews. Review allowance and pricing are product settings to decide before paid launch.

## Project structure

Keep three independent TypeScript projects in one repository. Each has its own `package.json`, lockfile, environment configuration, and build commands. The projects communicate through the Hono HTTP API, with no workspace packages or imports across folders. Follow [AGENTS.md](../AGENTS.md) for the detailed engineering conventions.

```text
e-scholar/
├── website/src/                         # Next.js, Tailwind, shadcn/ui, next-intl
│   ├── app/[locale]/                    # Public pages, student workspace, admin
│   ├── components/ui/
│   ├── features/<feature>/              # Components, hooks, and feature API calls
│   ├── lib/api/                         # Web client and local API types
│   ├── lib/query/                       # TanStack Query setup
│   ├── i18n/
│   └── styles/
├── backend/
│   ├── src/
│   │   ├── app.ts                       # Compose Hono routes and middleware
│   │   ├── index.ts                     # Node.js API entry point
│   │   ├── config/                      # Validate environment variables
│   │   ├── db/schema/                   # Drizzle models and relations
│   │   ├── routes/                      # Versioned API routers and OpenAPI
│   │   ├── middleware/                  # Session, permissions, errors, rate limits
│   │   ├── modules/                     # Auth, access, catalog, applications, billing,
│   │   │                                # uploads, reviews, help, and discovery
│   │   ├── integrations/                # Telebirr, Stripe, S3/R2, OCR, xKiro
│   │   └── jobs/                        # Worker entry point and job handlers
│   ├── database/schema.sql              # Base domain schema and permission seeds
│   └── drizzle/                         # Auth and domain migrations
├── mobile/src/                          # Expo and React Native
│   ├── app/                             # Expo Router screens and layouts
│   ├── components/ui/
│   ├── features/<feature>/              # Native components, hooks, and API calls
│   ├── lib/api/                         # Mobile client and local API types
│   ├── lib/query/                       # TanStack Query and lifecycle integration
│   ├── i18n/
│   └── theme/
├── AGENTS.md
└── docs/architecture.md
```

Next.js serves the public site, student workspace, and staff dashboard. It forwards browser requests from its own `/api` path to Hono. Server Components load initial page data. TanStack Query handles live client data, filters, and mutations on web and mobile. Expo calls Hono over HTTPS and uses its own Better Auth client. Hono validates requests with Zod and publishes a versioned OpenAPI contract. Each frontend owns its API client and types. The backend owns database access, matching rules, authorization, billing, and storage credentials. [Better Auth Hono integration](https://better-auth.com/docs/integrations/hono), [Better Auth Expo integration](https://better-auth.com/docs/integrations/expo)

Build the website and mobile app from their respective folders. Deploy the Hono API and background worker as separate processes built from `backend/`. The worker uses a PostgreSQL outbox with leased jobs, retry limits, and idempotent handlers. Public pages and media can use a CDN, while user, staff, and billing responses use private caching controls.

```mermaid
flowchart LR
    Web["Next.js website and admin"] --> API["Hono API"]
    Mobile["Expo app"] --> API
    API --> DB[("Neon Postgres")]
    API --> Storage["AWS S3 or Cloudflare R2"]
    API --> Payments["Telebirr and Stripe"]
    API --> AI["xKiro help answers"]
    Worker["Background worker"] --> DB
    Worker --> Sources["Official scholarship sources"]
    Worker --> Storage
```

| API area | Representative routes |
| --- | --- |
| Authentication | `/api/auth/*` for Better Auth and a Telegram onboarding flow |
| Catalog | `GET /api/v1/scholarships`, `GET /api/v1/scholarships/:id`, `GET /api/v1/guides/:slug` |
| Student workspace | `POST /api/v1/applications`, `PATCH /api/v1/applications/:id/tasks/:taskId` |
| Billing | `GET /api/v1/billing/plans`, `POST /api/v1/billing/orders`, `POST /api/v1/billing/orders/:id/proofs` |
| Staff access | `GET /api/v1/admin/access`, `PUT /api/v1/admin/templates`, `PUT /api/v1/admin/roles`, `PUT /api/v1/admin/assignments` |
| Staff payments | `GET /api/v1/admin/payments`, `POST /api/v1/admin/payments/:id/decision` |
| Premium reviews | `POST /api/v1/review-requests`, `GET /api/v1/review-requests`, and staff feedback endpoints |
| Website help | `GET /api/v1/help/articles`, `POST /api/v1/help/chat` |
| Scholarship discovery | `GET /api/v1/admin/discovery`, `POST /api/v1/admin/discovery/:id/decision` |
| Payment callbacks | `POST /api/v1/webhooks/telebirr` and the Better Auth Stripe webhook |

## Database schema

The [domain SQL](../backend/database/schema.sql) targets PostgreSQL 15 or newer. Apply it after the Better Auth migration creates `public."user"` with text IDs. Generate the auth schema from the pinned Better Auth configuration and its enabled plugins, then migrate it with Drizzle. Put the generated auth migration and the domain migration in one history under `backend/drizzle/`. Use a pooled Neon connection for app requests and workers and a direct connection for migrations. Keep the migrations and runtime credentials separate. [Better Auth database schema](https://better-auth.com/docs/concepts/database), [Drizzle adapter](https://better-auth.com/docs/adapters/drizzle), [Neon connection guide](https://neon.com/docs/connect/connect-from-any-app)

| Area | Main tables and relationships |
| --- | --- |
| Identity | Better Auth owns `user`, `session`, `account`, `verification`, and its plugin schema. `account` associates a provider identity with one user. |
| Access control | `roles` and `permissions` are joined by `role_permissions`. `user_roles` assigns additional roles to users. `permission_templates` and `template_permissions` define reusable bundles. |
| Scholarships | A `scholarship` has many `scholarship_cycles`. Each cycle has translations, source records, eligibility rules, and one or more deadlines. |
| Guides | A `guide` has localized `guide_revisions` containing ordered `guide_steps`. Publish a new revision to update guidance. Existing applications can keep their original revision. |
| Student workspace | Profiles hold language, timezone, education, citizenships, and English-test results. Users save cycles and can start one application per cycle with separate tasks and notes. |
| Payment catalog | `plans` describe the product and `plan_features` map plans to access. `plan_prices` supports country-specific and default prices by currency, billing period, and merchant account. |
| Telebirr payments | `payment_orders` snapshot price and duration. `payment_attempts` track checkout channels. `payment_proofs` and `payment_review_decisions` track evidence and decisions. `payment_settlements` enforce one confirmation per order and prevent reusing a verified transaction. |
| Stripe subscriptions | The Better Auth Stripe plugin manages Stripe customer and subscription state. `billing_events` tracks application processing of verified provider notifications. |
| Product access | `plan_access_grants` gives the product a single access check for a settled Telebirr order or a synced Stripe subscription. |
| Files and operations | `files` records provider, bucket, key, owner, purpose, upload status, and retention date. Notification preferences, `outbox_jobs`, and `audit_log` support background work and staff accountability. |

Add feature migrations after the base schema for the new workflows.

| Workflow | Proposed records |
| --- | --- |
| Premium reviews | `review_requests`, `review_request_files`, and `review_feedback` track ownership, assignment, status, private submissions, and staff responses. Use separate review permissions from payment review. |
| Website help | `help_articles`, `help_article_revisions`, and `help_chunks` track locale, publication, provenance, and indexed text. |
| Scholarship discovery | `discovery_sources`, `discovery_runs`, and `discovery_candidates` track approved source URLs, checks, proposed changes, evidence, and editorial decisions. Accepted candidates link to their catalog drafts or cycles. |

Persist eligibility criteria as typed rules with validated, versioned definitions, for example `citizenship_allowed`, `degree_level_required`, or `english_score_minimum`. Record an official source per rule. Matching returns **Meets requirement**, **Missing requirement**, or **Needs verification** with a reason. Keep published rules and guide revisions stable by recording changes in the editorial audit log and versioning changes that affect an active application.

Use ISO country and currency codes, integer amounts in the currency's minor unit, and IANA time zones. Validate the codes and zone names in Hono. Store a precise deadline in UTC alongside its published date and timezone. Show date-only deadlines as date-only. Keep equivalent price offerings as explicit regional prices, and let signed-in customers choose available currencies when supported.

## Admin and Customer

Seed **Admin** and **Customer** as system roles. Every authenticated user inherits Customer. It covers their own profile, saved scholarships, applications, and checkout. To provision the first Admin, sign in with a verified account and run a deployment-only bootstrap command against that immutable user ID. Admin receives every registered permission. For local demos, provision separate named Admin and Customer accounts with environment-supplied credentials. Production staff use individual accounts.

In **Admin → Access control**, give the dashboard three tabs.

| Tab | Actions |
| --- | --- |
| Roles | Create a role, apply one or more templates, preview the combined permissions grouped by area, and fine-tune the allowed actions. |
| Permission templates | Browse the starter bundles and save custom bundles. Show each action and its scope in plain language. |
| User assignments | Search for a user, assign one or more additional roles, and show their effective access. |

| Starter template | What it grants |
| --- | --- |
| Payment Reviewer | Open the staff dashboard, see the payment queue and evidence, approve a matched payment, reject proof, or request clearer proof. |
| Payment Triage | Open the dashboard and inspect the queue and evidence. |
| Content Editor | View, create, and revise draft scholarships, guides, translations, and sources. |
| Content Publisher | Edit drafts and publish or archive reviewed content. |
| Customer Support | Open the dashboard and see limited account and support information. |

Applying a template copies its permissions into the role. Show any difference when an Admin reapplies a template, so changing a template cannot silently broaden an existing role. The SQL excludes admin-only actions such as refunds, changing prices, and role assignments from every grantable bundle. Require the relevant queue, evidence, and decision permissions for manual payment approval. Check the user's identity and record ownership separately on personal endpoints. Resolve staff permissions on the server on every protected request. Record permission edits and assignments with actor, target, and before/after values. Serialize changes to Admin assignments and guard against removing the last active Admin.

Better Auth manages identity and sessions. Hono and the domain database own platform-wide authorization. Keep the Better Auth Admin plugin out of this design so there is a single authorization system for staff activity.

## Website help and RAG

The chatbot is public, with request limits. It answers how to use Schoaid in English and Amharic. Its knowledge comes from published platform help articles about navigation, accounts, application tracking, and platform billing. Scholarship listings, private account records, and uploaded documents are outside the launch knowledge base.

1. When an editor publishes or revises a help article, the worker indexes its headings and short passages by locale. Remove archived content from retrieval. Store each passage with its published revision and canonical help URL.
2. Hono validates the question and applies per-visitor limits and a service-wide provider budget. Retrieve a few relevant passages from Neon. Start with ranked PostgreSQL text search and curated Amharic aliases. Check retrieval quality using real English and Amharic questions before considering embeddings. [PostgreSQL text search](https://www.postgresql.org/docs/current/textsearch.html)
3. Send the question and relevant public passages to the xKiro chat endpoint from the backend. Use the model `qwen/qwen3.8-omni-flash:free` through the OpenAI-compatible API at `https://api.xkiro.com/v1`. Return concise answers with links drawn from the retrieved sources. Keep the provider, base URL, and model configurable and leave `XKIRO_API_KEY=` blank in the backend environment example. [xKiro model documentation](https://xkiro.com/models/qwen/qwen3.8-omni-flash:free)
4. For questions with weak matches, say the answer could not be found and link to the closest relevant help page, or to the Help index. If xKiro is unavailable or runs out of quota, return relevant help excerpts and their links. Keep the chatbot read-only and exclude raw chat questions from routine logs. Ask users to leave personal details out of chat.

Use short questions, bounded provider calls, and one generation request per answer. Keep the chatbot out of the initial page bundle until the user opens it.

## Weekly scholarship discovery

The backend worker checks official sources every week. The source registry starts with curated sponsor, government, and university pages, including official announcement pages that can reveal new opportunities. Approved staff can add and disable sources. The student catalog uses the same editorial review process for the initial listings and later discoveries.

1. Fetch due pages with timeouts and source-specific limits. Track the last check, source URL, and a fingerprint of the relevant content. Retry transient failures with backoff and surface broken sources in the staff dashboard.
2. Extract candidate details with links to their evidence. Compare them with the current listing using provider, programme, cycle, and canonical URL. Queue a new listing as a draft or show proposed changes next to the existing record. Flag uncertain deadlines and eligibility for review.
3. An editor reviews the supporting page, corrects fields, and accepts or dismisses the proposal. Approval to publish requires the existing publishing permission and records the approver and source. The worker cannot publish or replace a live listing.
4. After editorial publication, invalidate the affected public page caches and send opt-in reminders for verified deadline changes. Make the scan safe to retry so scheduled reruns and overlapping requests do not create duplicate proposals.

Use the existing PostgreSQL job queue and run the scheduler on the backend deployment. Show **Needs review**, **Accepted**, and **Dismissed** in the discovery queue, plus the source and the changed fields. Keep unconfirmed deadlines out of the Open filter.

## Sign-in and subscriptions

- **Google and Facebook.** Configure their Better Auth providers. Give users a verified email fallback when a social provider omits an email. [Google provider](https://better-auth.com/docs/authentication/google), [Facebook provider](https://better-auth.com/docs/authentication/facebook), [Better Auth missing-email behavior](https://better-auth.com/docs/reference/errors/email_not_found)
- **Telegram.** Use Telegram OpenID Connect and link by its verified `iss` and `sub`. Telegram supplies profile data and optional phone information. Its published claims omit email, which Better Auth's generic sign-in expects. For first-time Telegram registration, validate the OIDC response server-side, hold the verified identity briefly, and ask for an email that the user verifies with Schoaid. If that email belongs to an existing account, require sign-in and explicit linking. Returning Telegram users sign in by their linked provider identity. Prototype this callback and mobile handoff against the pinned Better Auth release before enabling Telegram. [Telegram Login](https://core.telegram.org/bots/telegram-login), [Better Auth Generic OAuth](https://better-auth.com/docs/plugins/generic-oauth)
- **Stripe.** Use the Better Auth Stripe plugin for recurring international subscriptions, checkout, and billing portal. Match allowlisted regional Stripe prices to plan codes. Let verified Stripe events drive the local access window and reconcile subscription state after retries or out-of-order events. Apply an explicit policy for trials, past-due periods, cancellation, refunds, and disputes. [Better Auth Stripe plugin](https://better-auth.com/docs/plugins/stripe), [Stripe webhooks](https://docs.stripe.com/webhooks)
- **Telebirr.** Sell prepaid access for a fixed period via direct merchant checkout or verified manual transfer. Offer renewal by a new purchase. Enable automatic renewals only after Ethio telecom confirms recurring merchant capability for your account and the integration has been validated. Existing prepaid access and subscription access use the same product permission check. Show existing active or scheduled access at checkout and offer a clear plan for moving from prepaid to recurring billing. [Telebirr developer portal](https://developer.ethiotelecom.et/user/product)

## Telebirr payment verification

**Direct checkout.** Hono snapshots the price and creates a merchant order with Ethio telecom. The student authorizes payment in Telebirr. The backend validates the provider notification under the merchant integration and queries the order when the callback is missing or inconclusive. Match the provider's reference, recipient account, amount, currency, and payment status to the expected order. Confirm server-side before granting access. Production setup needs an approved merchant account, signing credentials, and validation against the assigned merchant environment. [Telebirr web checkout](https://developer.ethiotelecom.et/docs/H5%20C2B%20Web%20Payment%20Integration%20Quick%20Guide/Introduction), [Telebirr order query](https://developer.ethiotelecom.et/docs/In%20App%20SDK%20Integration/queryOrder)

**Transaction number or screenshot.** Let the customer submit either or both. Save the screenshot privately. A worker can use Google Cloud Vision to extract the transaction reference, recipient, amount, and time. OCR provides evidence for lookup and review. Cloud Vision lists Amharic as experimental, so benchmark it on redacted examples of actual receipts and use a confidence threshold for manual review. [Cloud Vision OCR language support](https://cloud.google.com/vision/docs/languages)

**Merchant reconciliation.** Confirm a manual transfer only by matching the reference, recipient, amount, currency, and payment time against a transaction in your merchant account that belongs to that order. Ethio telecom documents merchant order lookup. Confirm with it whether your merchant contract includes lookup or exports for transfers that originated outside that checkout. If automated lookup is unavailable, a reviewer checks the official merchant transaction history or statement and records the matching entry. A screenshot with a plausible format or high OCR confidence cannot establish settlement.

**Review queue.** Queue blurry, ambiguous, mismatched, and unverifiable claims with a short reason. Authorized staff see the submitted reference, the screenshot, the extraction result, and the expected order. They can approve against a merchant record, reject with a reason, or request a clearer image or transaction number. Route even a readable receipt to a reviewer when authoritative lookup is unavailable. Let students see the status beside their order.

Handle successful confirmation in one database transaction. Lock the order, check the payment window and existing settlement, insert the verified reference, update the order and review status, write the access grant and audit event, and enqueue the customer notification. If two channels receive money for one order, reconcile the extra payment without granting access twice. Late, duplicate, and amount-mismatched receipts go to reconciliation. For a confirmed refund or reversal, update the order, revoke the corresponding grant, and retain an audit record. Account deletion needs a retention or pseudonymization workflow for records that must survive account closure.

## Storage

Select the destination for new uploads with an explicit server-side boolean. Reject unsupported values at startup. The same AWS SDK S3 client can use AWS endpoints or a configured R2 endpoint. Keep provider credentials in a deployment secret store. [Cloudflare R2 AWS SDK guide](https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/)

```dotenv
AWS_MODE=false
# AWS_MODE=true uses AWS S3. AWS_MODE=false uses Cloudflare R2.
AWS_REGION=
AWS_S3_PRIVATE_BUCKET=
AWS_S3_PUBLIC_BUCKET=
# AWS S3 uses the deployment IAM role or the standard AWS credential chain.
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_PRIVATE_BUCKET=
R2_PUBLIC_BUCKET=
```

Write the actual provider and bucket to every file record. Reads and deletes resolve that record, so changing `AWS_MODE` leaves older uploads accessible while both backends remain configured. Use scoped, short-lived upload URLs, verify the completed upload against its owner, size, and expected file type, and scan before OCR or reviewer access. Serve sensitive files using short-lived download URLs after an authorization check. Public illustrations use a separate bucket and cache policy. Delete receipt images according to the configured retention policy and keep the settlement reference and decision for reconciliation.

## Interface design

The student reference suggests a spacious, editorial layout with campus photography, a bright background, and a clear primary action. Use original campus imagery, pale sky-blue surfaces (`#F1F6FD`), navy text (`#152840`), and a sky-blue action color (`#2585F5`). Use sky blue and warm amber with text labels for verification and deadline states. On scholarship details, put funding, eligibility, deadline, **Save**, and **Start application** near the top. On mobile, prioritize **Discover**, **Applications**, **Guides**, **Saved**, and **Profile**.

The staff reference suggests a narrow icon rail, a labeled sidebar, and a quiet workspace with tabs and dense tables. Use a blue-black rail, a pale sky-blue workspace, mostly opaque cards with transparent borders, and blue selection states. Provide persisted light and blue-black dark themes. Use a full-width workspace. Put **Needs review**, **Awaiting new proof**, and **Resolved** at the top of Payments, with a split view for evidence and order details. Use shadcn/ui and Tailwind on the web and native components in Expo. Both projects follow the same documented palette and type guidelines using their own theme files. Check contrast, keyboard navigation, focus states, and Amharic text wrapping.

## International rollout

Keep interface translations separate from scholarship translations. Use localized URLs, locale fallback, configurable markets, and one account across devices. Keep the catalog country-neutral and enable payment methods by market and merchant capabilities. Check the Stripe merchant entity and activate any regional payment methods against that account's supported markets. [Stripe global availability](https://stripe.com/global)

The web can expose Telebirr and Stripe checkout. Before offering purchases for digital access inside store-distributed mobile apps, choose the billing approach allowed for each store and market. The mobile app can use shared account access wherever the applicable store rules allow it. [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/#payments), [Google Play Payments policy](https://support.google.com/googleplay/android-developer/answer/9858738)

## Implementation coverage

### Catalog and administration

- Set up `website/` and `backend/` as independent projects. Start with the Next.js shell, Hono, Better Auth, and ordered Drizzle migrations for Neon. Provide environment examples with blank secrets and a local path for provisioning Admin and Customer accounts.
- Build the English and Amharic public website, scholarship filters, detail pages, and official application links. Prepare up to 20 verified listings. Build the signed-in student flow for saved scholarships, applications, and progress checklists.
- Build the admin screens to draft, verify, and publish listings. Add permission templates and user role assignments. Check permissions and ownership in Hono.

**Finish line.** An Admin can publish a sourced listing. A Customer can find it, check its requirements, save it, and start a checklist. A Customer cannot access staff controls or another user's records. Exercise this flow through the website in both languages.

### Discovery, help, and Premium

- Implement editorial help articles and the weekly worker. Run a source check on demand in development. Compare evidence and changed fields in the admin review queue before any discovery proposal goes live.
- Add the public, rate-limited website help chatbot. Retrieve only published platform help in English or Amharic and return source links. Send grounded questions to xKiro and show relevant help excerpts when generation is unavailable.
- Add Premium guides, templates, and private workflows for document and essay review. Then connect S3/R2, direct Telebirr, manual payment evidence and review, prepaid renewal, and Better Auth Stripe subscriptions. Validate production sign-in providers against their test configurations and keep secret placeholders blank.

**Finish line.** A repeat source scan avoids duplicate proposals and staff control publication. The chatbot answers from published help and handles missing sources or provider failures. Test payments unlock the right account once, and authorized reviewers can process manual proof and Premium review requests. Configure real provider credentials and settle Premium pricing and allowances before taking live payments.

### Mobile and release

- Set up `mobile/` as a standalone Expo app. Use the existing API for login, discovery, saved scholarships, guides, and application progress. Show existing Premium access from the same account.
- Test Android and iOS sign-in, app links, and progress synchronization on real devices. Verify the main paths on slow connections. Decide which purchase flows to enable in each store and market before release.

**Finish line.** A student can sign in on mobile, resume an application started on the website, and see changes reflected on both devices. Android and iOS builds pass the applicable store submission checks before release.

## Operational configuration

Website launch preparation includes a localized footer and support pages, password recovery with 30-minute single-use tokens and session revocation, localized canonical and sharing metadata, published-catalog and guide sitemap entries, robots rules, and noindex private routes. Policy pages remain marked as drafts until the operator confirms their business details, policy copy, and refund choice. See [integration setup](integrations.md) and [source review](source-review.md).

Admin → Integrations uses the non-delegable role-management permission to show required setting names, configuration problems, and callback URLs without exposing credentials. `npm run providers:check` performs the same configuration inspection. `npm run help:evaluate` checks bilingual retrieval and fallback; `-- --generate` opts into calls to the configured model. The help chat is loaded only when opened. Provider-verified status still requires real provider accounts.

The Next.js auth forwarder resolves `BACKEND_URL` at runtime and preserves Better Auth's redirects and cookies. Public API reads retain explicit caching; private requests and authentication responses use no-store.

The implementation includes catalog change proposals and archived cycles, per-application requirement snapshots, pinned guide checklists, application notes and statuses, revision-aware guide/help editing, indexed help passages, discovered-field comparisons, per-source retries, regional checkout prices, configurable review allowances, payment adjustment records, reconciliation, and delayed account closure.

The initial review allowance is two documents and two essays per access period. Admin can change it in Billing management. This is an editable starter value. A Telebirr prepaid purchase starts a new allowance period when its access window begins. Stripe allowance counting follows the current subscription period.

Full confirmed Telebirr refunds and reversals revoke the corresponding access grant. Admin records the reference after money has actually been returned or reversed in merchant records. Stripe full-refund events and opened disputes suspend the related subscription access. A won dispute can restore access if the subscription remains eligible. Partial Stripe refunds retain access. Past-due and unpaid subscriptions have no access grace period.

Public scholarship and help responses have a bounded CDN cache. Next.js invalidates its tagged public fetches after successful mutations through its API proxy. Private responses stay outside shared caches.

Account closure requires verified email and a stopped card subscription. A pending request is cancellable for 30 days. The worker then removes the personal workspace and authentication records and replaces the account identity with a pseudonymous record for retained payment history. Current Admin accounts cannot schedule closure.

`compose.yaml` defines separate website, API, worker, authenticated scanner, and ClamAV services. Set the environment values and apply migrations before starting production traffic. Put HTTPS ingress in front of the website and expose the API separately over HTTPS when serving native clients. The scanner endpoint is private to the container network.

Provider credentials, merchant approval, callback registration, bucket permissions/CORS, outbound mail verification, signed device builds, and actual production deployment are external setup steps. Filling environment files enables configured code paths. Their live validation uses the corresponding provider accounts.
