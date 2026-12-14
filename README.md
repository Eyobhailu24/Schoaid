# Schoaid

Schoaid is a bilingual scholarship catalog, application workspace, and guide service. `website/`, `backend/`, and `mobile/` are independently installed and built. See the [architecture](docs/architecture.md) and [engineering guide](AGENTS.md).

The native app now includes student and staff workflows, application roadmaps, Ask Schoaid, account settings and distribution-specific billing. See [mobile implementation and release setup](docs/mobile-parity.md) for the store/Android APK profiles, required provider configuration and verification limits.

The website includes password recovery, localized metadata and sharing previews, a published-content sitemap, support and draft policy pages, and an adaptive footer. See the [integration setup](docs/integrations.md) for provider configuration and the [starter source review](docs/source-review.md) before publishing scholarship content. Admin → Integrations displays missing settings and callback URLs without exposing credentials.

## Run locally

Use Node.js 22.13 or newer and a new Neon branch or local PostgreSQL database. Run each block from the indicated folder.

### Backend

Copy `backend/.env.example` to `backend/.env` if needed. Set `DATABASE_URL`, a unique `BETTER_AUTH_SECRET` of at least 32 characters, and `BETTER_AUTH_URL` to the website origin. Set `DATABASE_MIGRATION_URL` to the direct Neon URL when the application uses Neon’s pooled endpoint.

```sh
npm ci --include=dev
npm run db:migrate
npm run db:seed
npm run db:seed-services
npm run dev
```

Run `npm run worker` in a second terminal from `backend/` for weekly discovery, receipt OCR, expired file cleanup, provider reconciliation, and deadline email jobs. To scan immediately from that folder, run `npm run discovery:scan`. Published content is controlled through **Editorial review**.

### Website

Copy `website/.env.example` to `website/.env.local` if needed. Keep `BACKEND_URL` pointed at the running Hono service and use the same website origin as `BETTER_AUTH_URL`.

```sh
npm ci --include=dev
npm run dev
```

Visit [localhost:3000](http://localhost:3000). Sign up for a local account and read its ID at [your account endpoint](http://localhost:3000/api/v1/me). Run `npm run admin:grant -- <user-id>` from `backend/` to provision the first Admin. Every authenticated account inherits Customer. Admins and authorized staff land in the admin dashboard after sign-in; customers land in their personal dashboard. In **Admin → Access control**, open Roles to add a role from a template or from scratch. Open User assignments, search for a user, select them, and assign or revoke their roles.

The catalog seed contains 20 official-source drafts. Confirm the current cycle and publish the listings you want visible. A separate seed installs bilingual guides for all 20 starter opportunities, general guides, Premium templates, and public help. Existing edited text is preserved.

### Mobile

For signed builds, release artifacts, website downloads and update automation, see [Mobile releases](docs/mobile-releases.md).

For social sign-in setup and uploaded/YouTube teaching media, see [Sign-in and teaching media](docs/auth-and-teaching-media.md).

Copy `mobile/.env.example` to `mobile/.env`. Point `EXPO_PUBLIC_API_URL` at the Hono service HTTPS origin and `EXPO_PUBLIC_SITE_URL` at the Next.js site. For local devices, use a reachable development backend and bind Hono to the appropriate interface with `HOST`. Build a development client to test native OAuth and the `escholar` callback scheme.

For Expo Go on a physical phone, set both public URLs explicitly in `mobile/.env`; files in `backend/` are not loaded by Expo. Use origins without `/api/v1` or a locale path. After changing them, reload the app. If the running Metro server started before the file existed, restart it from `mobile/` with `npx expo start --go --clear` and scan its QR code again. `10.0.2.2` is the Android emulator's route to your computer; it does not work on a physical phone. To use a local backend instead of the deployed API, use the computer's Wi-Fi IP, run the backend with `HOST=0.0.0.0`, and allow its port through the private-network firewall. The phone and computer must be on the same reachable network.

```sh
npm ci --include=dev
npm run start
npm run build
```

The mobile app shares saved scholarships, applications, guide access, and review updates with the website. Store builds use native subscriptions; the direct Android build uses Stripe and Telebirr. The native export command builds JavaScript bundles for Android and iOS. Signed device builds and store distribution use a separate release process.

## Connect providers

| Integration | Configuration |
| --- | --- |
| Google and Facebook | Set the provider credentials and register `<website-origin>/api/auth/callback/google` or `/facebook`. Email/password is enabled locally by default. In production, it requires an explicit flag. |
| Telegram | Set the OIDC client ID and secret, register `<website-origin>/api/auth/telegram/callback`, and configure Resend for verification codes. Native Telegram sign-in opens a browser for consent and returns to the app. Link Telegram to an existing account from the website profile. |
| Stripe | Set the server secret, recurring Premium price ID and signing secret. Direct the Stripe webhook to `<website-origin>/api/auth/stripe/webhook`. Verify the subscription lifecycle against the Stripe test environment. |
| Telebirr direct | Set the H5 checkout and merchant endpoints, fabric and merchant application IDs, signing keys and `TELEBIRR_NOTIFY_URL` ending in `/api/v1/webhooks/telebirr`. Verify against the merchant environment assigned by Ethio telecom. |
| Telebirr manual | Set the recipient, price in ETB minor units, and access months. The reviewer records the matching entry from the actual merchant statement. Cloud Vision can extract receipt fields for triage when `GOOGLE_VISION_API_KEY` is present. |
| Storage | Set `AWS_MODE=true` for AWS S3 or `false` for Cloudflare R2. Configure the selected private bucket. Allow browser PUT requests from the website origin with `Content-Type` and `If-None-Match` in the bucket CORS configuration. Keep both provider settings if existing files span both. |
| File scanning | On production, set `FILE_SCAN_URL` to an authenticated HTTPS endpoint that accepts the raw upload in a POST and replies with JSON `{"clean":true}` only for a clean object. Set `FILE_SCAN_TOKEN` for the bearer credential. |
| RAG and email | Configure `XKIRO_API_KEY` for model-generated answers. The default model is `qwen/qwen3.8-omni-flash:free`. The Help page can also surface relevant published articles. Configure `RESEND_API_KEY` and `MAIL_FROM` for deadline updates. |

The versioned API document is served at `/api/v1/openapi.json`. Private download URLs expire after one minute. The original campus image is a compressed WebP in `website/public/quad-hero.webp`.

List endpoints `/api/v1/saved`, `/applications`, `/guides`, `/help/articles`, and `/review-requests` accept `page` (starting at 1) and `pageSize` (default 20, maximum 100). They return `{ items, total, page, pageSize, hasNext }`. `/api/v1/billing` accepts the same parameters and returns that envelope inside `orders`, alongside access and subscription information. Sorting includes a unique tie breaker. Website lists use URL-based page navigation; mobile lists request one bounded page at a time. Existing scholarship search remains at 12 records per page; admin lists retain their existing search/sort pagination. Small configuration catalogs and dashboard summaries remain separate from full collection listings.

These collection responses replace the previous arrays, so deploy the backend, website and mobile client changes together. `/api/v1/scholarships/:id/activity` reads only the signed-in user's saved flag and application identifier for that scholarship. Application links use `?application=<id>` and article citations use `?article=<slug>` so records remain reachable beyond the first page. The guide sitemap reads every guide page in bounded batches.

Website collections share numbered pagination with a highlighted current page and ellipses for long lists. Links preserve filters and search; scholarship navigation also preserves its section anchor. Scholarship responses include `total` and `pageSize` to support direct page selection, defaulting to 12 records with a maximum of 100 per request.


## Administration

The admin uses one collapsible desktop sidebar and a mobile navigation sheet, with **My profile**, theme selection and logout. The sidebar has no profile avatar or Discovery section. Old admin Discovery URLs redirect to the dashboard; existing backend monitoring and data are retained. Collections share URL-based search, sorting and pagination. Each section and subsection has its own route; selecting a record opens its detail/editor page. Roles, permission templates, users, scholarships, content and billing configuration have permission-checked management actions.

Admin creation forms generate internal IDs, codes and URL names on the backend. Operators enter readable names and business details. Existing identifiers and URLs remain stable when a record is edited. Country and currency selections use named dropdowns; guide editors select linked scholarships by title. Regional prices are listed by plan name and billing details. Enter prices in normal currency units; the website converts them exactly to integer minor units for the API. Stripe price IDs and merchant transaction references remain provider-supplied values. Immutable details are shown as text.

Admins manage their own account at `/en/admin/profile/account`, with separate security and session pages. Students use `/en/profile/account`, `/security`, `/sessions`, `/study` and `/preferences` beneath the profile route. Account details, password and session controls share the same components across both roles. Name changes affect only the signed-in user. Email changes require a verified current email, approval in its inbox and verification in the new inbox; email delivery must be configured. Password changes require the current password and revoke other sessions. Social-only accounts can set a password through the verified email recovery flow. Session management requires recent authentication and never returns session tokens through the product API.

Study details and preferences have separate PATCH endpoints so saving one preserves the other. Scrollbars use the page, sidebar, card and popover surface tokens in both themes, with native forced-color behavior retained.

**Users** supports creation with an initial password, profile updates, suspension/reactivation, session revocation and account closure. Closing an account anonymizes personal data and retains financial history. Active subscriptions must end first. The last active Admin cannot be removed or suspended. Built-in Admin and Customer roles cannot be edited or deleted; assigned custom roles must be revoked or reassigned before deletion.

In **Editorial review**, editing a published scholarship saves a proposal. Publishing applies the reviewed change atomically and retains its previous version. Existing applications retain their original requirements and guide checklist. **Help & guides** has separate guide and help-article lists, dedicated editors, revision history, previews, publication and archiving. Published content must be archived before deletion; referenced guide history is retained.

**Billing management** controls plans, their feature permissions, regional prices and document/essay allowances. Each regional price belongs to a plan, and checkout grants access to that plan. Activate a Stripe regional price only after its amount, currency and period match the provider price. Price identity, plan, amount, currency and period are immutable once created; retire an old offer and create a new price for these changes. The starter review allowance is two documents and two essays per access period. Full manual refunds and reversals are recorded only after checking the completed action in merchant records. Payment history is retained.

Payment queues have separate needs-review, awaiting-proof and resolved pages. Review managers can assign reviewers and manage feedback and request status. Backend discovery continues to process sources and retry failures with backoff. Set `DISCOVERY_INTERVAL_DAYS=7` or `14` for the default interval; **Automation / Schedules** can override the schedule or pause automatic scans. Provider credentials remain in backend environment configuration.

Backend HTTP handlers and request schemas live with their domains under `backend/src/modules/<feature>/`; `routes/v1.ts` composes the routers and publishes `/api/v1/openapi.json`. Run `npm run db:migrate` before starting this version, including migrations `0007_admin_management` and `0008_admin_plan_prices`.

## Deployment

For Railway, set the backend service's **Root Directory** to `/backend` and use the `Dockerfile` in that directory. Remove any `RAILWAY_DOCKERFILE_PATH` override pointing to `backend/Dockerfile`; the Dockerfile is detected automatically inside the selected root. The image starts with `npm start`; use `npm run db:migrate` as the pre-deploy command. Store production environment variables in Railway's Variables tab. The schema is bundled at `backend/database/schema.sql`, and the API binds to `HOST=0.0.0.0` and Railway's injected `PORT`. From the repository root, an equivalent backend build is `docker build -t schoaid-backend ./backend`.

For the Railway website service, set **Root Directory** to `/website` and let it detect that directory's `Dockerfile`. Remove a `RAILWAY_DOCKERFILE_PATH` override pointing to `website/Dockerfile`. Leave the start command unset so the image runs `node server.js` using Next.js standalone output. Set `BACKEND_URL` to the deployed Hono origin and `SITE_URL` to the public website origin in Railway's Variables tab. The runtime receives these variables from Railway; local `.env` files are excluded from the image. From the repository root, build it with `docker build -t schoaid-website ./website`.

Fill the backend environment file and configure the public website origin, Neon connections, provider callbacks, private buckets, scanner token and outbound mail domain. From the repository root, build and start the containers with:

```sh
docker compose build
docker compose run --rm backend npm run db:migrate
docker compose run --rm backend npm run db:seed
docker compose run --rm backend npm run db:seed-services
docker compose up -d
```

The API, worker and scanner run as separate processes. The scanner sends uploads to ClamAV and denies access until scanning succeeds. The private scanner transport is explicitly allowlisted with `FILE_SCAN_INTERNAL_HOST`. Put an HTTPS reverse proxy in front of port 3000. Native clients need a separately reachable HTTPS API origin.

For device builds, link the mobile project to your Expo account and set its API/site environment values. `mobile/eas.json` includes development, preview and production profiles. Store credentials and distribution remain account-specific setup.

The native app uses Expo SDK 58 with its matched React Native and React versions. The Expo fingerprint dependency uses a scoped minimatch override for the patched release.

## Knowledge and automation administration

Admin has dedicated **Discovery review**, **Knowledge**, and **Automation** sections. Each list, editor, review and settings view has its own URL. Lists share search, sorting, status filters where applicable, and server pagination.

- **Discovery review** lists candidates, approved sources and discovery runs. Open a candidate to inspect its official source and captured evidence, correct the proposed fields, and create an editorial draft or dismiss it. Acceptance does not publish the draft. Existing scholarship links are retained; new URL identifiers are generated automatically. Sources with candidate history can be paused instead of deleted.
- **Knowledge** shows published Help revisions, indexing status and searchable passages. Content actions link to the existing Help editor. Reindex requests are queued, and drafts/archived revisions never become retrieval evidence. Assistant testing shows retrieved passages, citations and whether generation or fallback supplied the answer, in English or Amharic. Generation is opt-in in the testing form, requires `XKIRO_API_KEY`, and shares the configured daily request budget with public chat. The budget is a 24-hour window beginning with its first request. Retrieval uses PostgreSQL full-text search.
- **Automation** shows worker heartbeat, supported tasks, job attempts, execution history and safe error summaries. A heartbeat older than 90 seconds is shown as offline. The discovery schedule supports 7 or 14 days; queue processing runs about every 15 seconds and maintenance about every five minutes. Completed maintenance may have found no eligible work. History starts with migration `0009_knowledge_automation`; older jobs have no reconstructed attempt history.

Run `npm run db:migrate` from `backend/` before using these pages. New permissions are `knowledge.read`, `knowledge.manage`, `automation.read`, and `automation.manage`; full Admin receives them through the existing permission policy. Delegated managers also need the matching read permission and `staff.enter`. Discovery continues to use catalog read/edit/publish permissions. Requesting a manual discovery scan additionally requires `catalog.publish`.

Run `npm run worker` continuously as a separate service, or use the existing `worker` service in `compose.yaml`. The UI reports actual heartbeat rather than assuming that an API process is a worker. Administrative run/reindex actions enqueue work; they do not spawn server processes. Retries reuse the same job and delivery identity and reject completed, actively leased, or ineligible jobs. Maintenance uses database advisory locks across workers. Job detail responses omit raw payloads, credentials and provider response bodies.

For indexing alone, run `npm run knowledge:index` from `backend/`. It drains ready Help indexing batches (up to 1,000 jobs per invocation), without sending emails, scanning external sources, reconciling payments or deleting expired data. Use `npm run db:seed-services` to install missing starter Help content while preserving edited revisions, then `npm run help:evaluate` for the bilingual retrieval checks. Missing AI, email and OCR configuration stays visible in readiness; the admin does not store provider keys.

## Ask Schoaid website helper

Public and student pages have a persistent Ask Schoaid launcher. It opens a desktop panel or a mobile sheet; the chat interface loads on demand. The Help page opens the same conversation. Conversations stay in browser memory across navigation, keep up to 24 displayed messages, and send at most eight bounded messages plus a route category for follow-ups. They are cleared when the account or locale changes, or when the header signs out. They are not saved as chat transcripts on the backend or in browser storage. The assistant is hidden inside the admin workspace.

The assistant retrieves published Help passages and published Platform guidance. It explains the site, account access, password changes versus recovery, My Space, discovery, applications, guides, reviews, preferences and billing in English or Amharic. Supported common wording and password misspellings are normalized. Approved navigation destinations produce the action buttons; model text cannot supply navigation URLs. Some current regional offers and configured login methods are fetched from backend configuration/data when relevant. This does not verify a customer's payment, identify their private records, or guarantee eligibility.

Admin / Knowledge / Platform guidance has separate list, new and editor pages. Save drafts, then publish when ready. Draft edits preserve the last published snapshot; archiving removes an entry from retrieval immediately, and saving an archived entry does not restore it. Publishing also updates its searchable text in the same transaction. Version checks reject stale edits. The existing knowledge read/manage permissions protect these actions. Guidance languages are separate entries; IDs are generated automatically and helpful destinations are selected from a fixed list.

Apply migration `0010_platform_guidance`, then run `npm run knowledge:seed` from `backend/` to add missing bilingual starter guidance. Seeds preserve existing entries and edits. The standard services seed also includes these entries. Platform guidance is searchable immediately after publication; Help article chunks still use the indexing worker. Keep the guidance current when changing page names, buttons or workflows. Admin assistant testing can include a selected page category and shows retrieved evidence. `npm run help:evaluate` checks both Help and Platform guidance destinations without provider generation by default.

The existing AI generation settings and request budgets apply. If generation is unavailable or a provider reply has invalid citations, the assistant returns a retrieved passage. Unsupported questions receive a plain explanation and a Support link. The client and backend redact common email, URL, long-number and explicitly labelled secret patterns before generation; users should still never enter passwords, codes, reset links or card information in chat. No additional external service or secret is required for retrieval.

## Application Roadmaps

Apply migrations `0011_application_roadmaps` and `0012_roadmap_source_versions` before starting this version. From `backend/`, run `npm run roadmaps:prepare` to add missing English and Amharic research drafts for the catalogue. This is idempotent and preserves existing drafts. These are editorial scaffolds with unverified sources and empty instructions, not complete published application or visa guidance. Preparation also adds bilingual roadmap usage instructions as private Knowledge / Platform guidance drafts; review and publish those when releasing the feature. Existing guidance edits are preserved. Admin can also create a US reference template covering evaluation requirements, university applications, admission documents, SEVIS, DS-160, financial evidence, the embassy process and travel preparation. Editors must determine the applicable process for the specific scholarship, institution, cycle and applicant route.

**Admin / Application Roadmaps** has searchable, sortable, paginated lists and separate URLs for coverage, metadata, stages, steps, official sources, media, publication history and published previews. Nested IDs are generated automatically. Stages and steps can be reordered. Conditions support citizenship, residence, degree, funding, university and visa type; all conditions must match. Prerequisites support parallel work while preventing completion before applicable prerequisites. Enter fees in normal currency amounts; the API stores integer minor units. Publication requires reviewed instructions for every step and linked official sources manually verified within 180 days. Editing preserves the previous published revision. Published history is immutable; archive published roadmaps instead of deleting them.

The new staff permissions are `roadmaps.read`, `roadmaps.edit`, `roadmaps.media.manage`, and `roadmaps.publish`, alongside `staff.enter`. Full Admin inherits them. The Roadmap editor and Roadmap publisher permission templates support separate preparation and publication responsibilities. Editors can request source checks and AI drafts; publishers acknowledge source changes and publish or archive. Billing plan management exposes the `application_roadmaps` feature, enabled for the existing Premium plan by the migration. Other plans must explicitly include it.

Students open a preview from a scholarship or their application checklist. Previews contain only the published overview and stage names. Detailed instructions, teaching media, completion changes and step assistance require active `application_roadmaps` access and ownership of the application. Each student starts on a pinned published revision and can resume at the next applicable step with satisfied prerequisites. Reopening a prerequisite resets its dependents while keeping their notes. Updates have a separate review page showing new, changed and removed steps, including media. Adoption is explicit; changed steps and their dependents return to To do, while private notes remain. Route detail changes also recheck completion. Removed step notes remain available. Expired access preserves readable personal progress and notes while hiding paid details. The overview fetch omits step bodies; opening a step fetches only that step's instructions. Private queries include account and application identity and are cleared by the existing sign-out flow.

Images, PDFs and videos use the existing private S3/R2 adapter. New writes follow `AWS_MODE`; reads use the recorded provider. Images/PDFs are limited to 10 MB and MP4/WebM videos to 100 MB. Upload browser-ready video; there is no transcoding or adaptive streaming. Use transcripts and screenshot descriptions, captions and percentage-based callouts. The worker verifies file signatures, scans files, and seals them under private keys. Teaching media processing requires the scanner in every environment; configure ClamAV to accept the permitted stream size. Playback URLs expire after five minutes. Bucket CORS must permit the website's exact origins, PUT/GET/HEAD, and Content-Type, If-None-Match and Range headers. No paid videos are stored as YouTube embeds.

Unpublished asset titles and transcripts can be edited. Published teaching media is immutable; upload and attach a replacement for a new revision. Duplicating a roadmap creates independent private media copies in the worker and requires fresh editorial review. Media referenced by drafts, published revisions or active copy jobs cannot be removed. Removing an unused file queues its storage cleanup; the cleanup worker must finish before its empty parent draft can be deleted. Published media remains with its revision.

Run `npm run worker` continuously. Catalogue preparation from Admin is queued and processes bounded batches. Source checks are queued on publication and weekly thereafter, and can be requested manually. Each URL is checked in a separate job, with public-address validation and bounded responses. Draft, latest published and student-pinned source URLs are monitored separately. Detected changes require publisher acknowledgment; they do not automatically replace instructions. AI drafting uses recently checked source passages, the existing Knowledge generation settings and shared daily budget. It can prepare explanations in the roadmap's selected language, keeps the structure and links, and resets step review. It never publishes. Edit version checks prevent queued AI work from overwriting a changed draft. Job status is available on the roadmap pages and in Automation.

Ask Schoaid uses the current owned, entitled roadmap step as additional evidence, without sending private notes or route answers to the provider. Source review warnings prevent it from presenting outdated step requirements as confirmed. General website questions still use the public Help and Platform guidance. Roadmap conversations are separated by account, locale, application and step and remain in browser memory only.
