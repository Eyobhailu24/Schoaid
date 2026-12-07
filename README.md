# Schoaid

Schoaid is a bilingual scholarship catalog, application workspace, and guide service. `website/`, `backend/`, and `mobile/` are independently installed and built. See the [architecture](docs/architecture.md) and [engineering guide](AGENTS.md).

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

Run `npm run worker` in a second terminal from `backend/` for weekly discovery, receipt OCR, expired file cleanup, provider reconciliation, and deadline email jobs. To scan immediately from that folder, run `npm run discovery:scan`. Staff can open **Discovery** to review candidates. Published content is controlled through **Editorial review**.

### Website

Copy `website/.env.example` to `website/.env.local` if needed. Keep `BACKEND_URL` pointed at the running Hono service and use the same website origin as `BETTER_AUTH_URL`.

```sh
npm ci --include=dev
npm run dev
```

Visit [localhost:3000](http://localhost:3000). Sign up for a local account and read its ID at [your account endpoint](http://localhost:3000/api/v1/me). Run `npm run admin:grant -- <user-id>` from `backend/` to provision the first Admin. Every authenticated account inherits Customer. In **Admin → Access control**, use a template to build a role, choose any additional permissions, and assign it by email.

The catalog seed contains 20 official-source drafts. Confirm the current cycle and publish the listings you want visible. A separate seed installs bilingual guides for all 20 starter opportunities, general guides, Premium templates, and public help. Existing edited text is preserved.

### Mobile

Copy `mobile/.env.example` to `mobile/.env`. Point `EXPO_PUBLIC_API_URL` at the Hono service HTTPS origin and `EXPO_PUBLIC_SITE_URL` at the Next.js site. For local devices, use a reachable development backend and bind Hono to the appropriate interface with `HOST`. Build a development client to test native OAuth and the `escholar` callback scheme.

```sh
npm ci --include=dev
npm run start
npm run build
```

The mobile app shares saved scholarships, applications, guide access, and review updates with the website. Checkout is available in the web app. The native export command builds JavaScript bundles for Android and iOS. Signed device builds and store distribution use a separate release process.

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


## Administration

In **Editorial review**, editing a published scholarship saves a proposal. Publishing applies the reviewed change atomically and retains its previous version. Existing applications retain their original requirements and guide checklist. **Help & guides** supports drafts, revision history, previews, publication, and archiving.

**Billing management** controls regional prices and document/essay allowances. Activate a Stripe regional price only after its amount, currency and period match the provider price. The starter review allowance is two documents and two essays per access period. Full manual refunds and reversals are recorded only after checking the completed action in merchant records.

The payment queue has review, awaiting-proof, and resolved tabs. **Discovery** compares extracted source values with the current listing. Failed sources retry with backoff. Set `DISCOVERY_INTERVAL_DAYS=7` or `14` to choose the scan interval.

## Deployment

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
