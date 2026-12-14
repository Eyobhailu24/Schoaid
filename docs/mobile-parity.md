# Native mobile implementation and release setup

The Expo app uses the same Hono API, Better Auth accounts, permission checks, application records and Premium grants as the website. It remains a standalone npm project. It does not render the website in a WebView.

## Screens and behavior

| Area | Native implementation |
| --- | --- |
| Discovery | Server-paginated scholarship cards, debounced search, country/funding/degree/status filters, details, matching, saved scholarships and official application links |
| My Space | Applications, task checklists, notes, statuses, reviews, billing and account shortcuts |
| Account | Name and verified email changes, password recovery and changes, study details, preferences, device sessions, closure and sign-out |
| Roadmaps | Published previews, Premium checks, pinned revisions, route details, prerequisites, progress, private notes, resume, update review and adoption, expired-access behavior |
| Teaching media | Private image/video/PDF playback, image callouts, transcripts, expiring URL refresh and native video controls |
| Ask Schoaid | Bounded multi-turn conversations, website guidance, helpful navigation and owned, entitled roadmap step context |
| Admin | Editorial content, users, roles/templates/assignments, guides/help/history, payment evidence/decisions, reviews, plans/prices/allowances/adjustments/reconciliation, discovery, knowledge/guidance/testing, automation, integrations and roadmaps |

Admin sections and subsections have their own Expo Router URLs under `/admin`. The catch-all route selects a feature configuration; it does not turn subsections into local-only tabs. Read-only operational history stays read-only. Hono enforces each mutation's permissions and integrity rules.

Reusable native controls provide light and blue-black themes, English/Amharic copy, searchable country/time-zone/currency/record pickers, native dates, switches, confirmations and compact numbered pagination. IDs and generated codes are retained internally, rather than shown as editable inputs. Admin forms use a mobile-owned snapshot of the versioned API input contracts; server validation remains authoritative.

After API input changes, run `npm run api:sync -- https://YOUR_API_ORIGIN` from `mobile/` and review the updated contract snapshot. The script reads public OpenAPI over HTTP and never imports another project's source.

## Distribution

Run these commands from `mobile/`. Configure `EXPO_PUBLIC_API_URL` to the deployed backend's HTTPS origin and `EXPO_PUBLIC_SITE_URL` to the deployed website origin in the EAS environment used by the build. These are public addresses, never secrets.

```sh
npm ci
npm run typecheck
npx expo start --dev-client
```

Use a development build for in-app purchases. Expo Go cannot exercise the store module. Rebuild the development client after adding native dependencies.

```sh
npx eas-cli build --profile store --platform android
npx eas-cli build --profile store --platform ios
npx eas-cli build --profile direct --platform android
```

- `store`: native App Store or Google Play subscription checkout, purchase restoration and store subscription management. External Stripe/Telebirr purchase buttons are excluded.
- `direct`: a separate Android APK with the existing Stripe and Telebirr payment flows. It shares account access with the website and store builds.
- `production` is an alias for the store profile; `preview` is an alias for the direct Android profile. The existing development profile remains available.

The profiles currently use the existing application identifier `app.escholar.mobile` and scheme `escholar`. Keep signing credentials consistent for updates. A direct APK and the Play version with the same identifier are alternative installations, rather than two independently installed apps. Keep `APP_DISTRIBUTION` fixed for a binary; separate direct/store update channels and fingerprint runtime compatibility prevent incompatible OTA updates. See [mobile releases](mobile-releases.md) for build and update commands.

Native controls, media and store modules require signed device builds. JavaScript export is a bundling check, not an APK/IPA or store submission.

## Backend store configuration

Apply migrations from `backend/`, then deploy the API and the separate worker with the new dependencies:

```sh
npm ci --include=dev
npm run db:migrate
```

Keep all of the following values on the backend. Blank placeholders are in `backend/.env.example`.

1. Set `STORE_BILLING_ENVIRONMENT=sandbox` for initial testing. Use `production` for live purchases.
2. Generate `STORE_BILLING_ENCRYPTION_KEY` as 32 random bytes encoded in 64 hexadecimal characters. Keep it stable and backed up: it encrypts purchase references needed for reconciliation. Rotating it requires re-encrypting existing references.
3. Map only approved store products to existing Schoaid plan codes, for example `{"your.actual.product.id":"premium"}`. The backend checks this mapping; the app cannot select its own entitlement or expiration.

### App Store

1. Create the app in App Store Connect with the existing bundle identifier. Create auto-renewable subscriptions and complete their price, period, localization and review information.
2. Create an App Store Server API key. Set `APPLE_STORE_ISSUER_ID`, `APPLE_STORE_KEY_ID` and `APPLE_STORE_PRIVATE_KEY` from that key. The private key is a backend secret.
3. Set `APPLE_STORE_BUNDLE_ID=app.escholar.mobile`, `APPLE_STORE_APP_ID` to the numeric App Store app ID, and `APPLE_STORE_PRODUCTS` to your product-to-plan JSON mapping.
4. Configure App Store Server Notifications V2 to the public API endpoint `/api/v1/webhooks/apple-store`.
5. For TestFlight/App Review against a production-configured API, explicitly enable `STORE_BILLING_ALLOW_SANDBOX=true`. Both environments remain separately identified. Without that flag, a sandbox backend accepts sandbox purchases and a production backend accepts production purchases.
6. Test on a signed iOS build. The server verifies Apple's certificate chain, app identity, environment, current subscription status and the account token attached to the purchase before granting access. [App Store Server API](https://developer.apple.com/documentation/appstoreserverapi)

Apple sign-in is configured separately from purchases: set `APPLE_SIGN_IN_CLIENT_ID` and `APPLE_SIGN_IN_CLIENT_SECRET`, and register the website's `/api/auth/callback/apple` callback with the Apple Services ID. Replace a manually generated sign-in client-secret JWT before it expires. [Better Auth Apple setup](https://better-auth.com/docs/authentication/apple)

Social sign-in still uses the website's existing auth callback/proxy and returns to the `escholar` app scheme. Keep the website-to-API proxy and provider callback URLs working. Native Telegram account linking uses a short-lived, one-time PKCE handoff bound to the verified user and their current session; revoking that session invalidates the pending link.

### Google Play

1. Create the app, subscription products and base plans in Play Console. Upload a signed store build to an appropriate testing track and add licensed testers.
2. Enable the Google Play Android Developer API in the linked Google Cloud project. Give a dedicated service account the Play Console access needed to view/manage subscriptions.
3. Set `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` to its service-account JSON, `GOOGLE_PLAY_PACKAGE_NAME=app.escholar.mobile`, and `GOOGLE_PLAY_PRODUCTS` to the approved product-to-plan mapping.
4. Configure Real-time Developer Notifications through Pub/Sub. Use an authenticated push subscription targeting `/api/v1/webhooks/google-play` on the public API.
5. Set `GOOGLE_PLAY_NOTIFICATION_EMAIL` to the push service account's email and `GOOGLE_PLAY_NOTIFICATION_AUDIENCE` to the exact OIDC audience configured on that push subscription. Give the push service account the permissions needed to issue its OIDC tokens.
6. Use licensed test purchases with a sandbox-configured backend, or explicitly enable the sandbox allowance on the production API for testing. The backend verifies purchase tokens through Google, matches the obfuscated account identifier, and acknowledges verified purchases. [Subscription verification](https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2/get), [Real-time notifications](https://developer.android.com/google/play/billing/getting-ready#configure-rtdn)

### Access and reconciliation

Store purchases create source-linked rows in `plan_access_grants`, so website guides, reviews and roadmaps use the same access checks. Replays do not duplicate grants. Billing holds, expiration and revocations remove access; a cancelled renewal retains eligible paid access until its end. Google replacement tokens retire the replaced subscription's grant.

A database sequence orders verification attempts across API/worker processes. Older observations cannot overwrite newer ones. Purchase tokens are encrypted at rest and are excluded from client subscription status. Apple signatures and Google push identities are verified before notifications can update access.

The existing worker reconciliation task refreshes a bounded batch of subscriptions and repairs missed notifications. Admin → Integrations shows store configuration requirements without disclosing secret values. Website Billing also links store customers to the store that manages their subscription. Recurring store customers must turn off renewal before scheduling account closure or starting a second web subscription.

## Verification recorded during implementation

- Backend, website and mobile TypeScript checks passed during implementation.
- 94 focused backend checks passed with temporary database accounts and mocked Google responses, covering native authentication, ownership, cross-account rejection, access, replay, holds, expiry, sandbox separation, webhook authentication, encryption, reconciliation, review grants, paginated staff lists and ordered roadmap child queries. No live purchases were made.
- 13 native Telegram linking checks passed, covering verified accounts, PKCE, one-time handoffs and revoked-session rejection. No Telegram login or messages were sent to the provider.
- 36 focused checks passed for native form contracts, field defaults, currency parsing and pagination. A JSX scan also checked for raw text outside native Text components.
- Android and iOS Hermes JavaScript exports passed. These do not validate native SDK linking or device layouts.
- A targeted icon import reduced unique bundled font assets from 19 / 4,076,840 bytes to 1 / 389,724 bytes. Compared with the earlier expanded-app export, the later export including the native date picker measured 3,611,397 Android Hermes bytes versus 3,912,620, and 3,614,616 iOS bytes versus 3,925,805. These are bundle measurements, not frame-rate or startup benchmarks.

The implementation uses server pagination, virtualized lists, cancellation/debouncing, short account-scoped memory caches, screen/app/network lifecycle handling and file-URI uploads. Protected media is loaded only when requested; uploads do not turn entire files into JavaScript byte arrays.

Before release, configure the real products and credentials, test signed Android/iOS builds and the direct APK, exercise real sandbox purchase/restore/renewal/refund flows, and inspect English/Amharic layouts, focus, media and slow-network behavior on devices. No emulator or connected device was available in this session. Store submission, live provider verification and device performance remain external release checks.
