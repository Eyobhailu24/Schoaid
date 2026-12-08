# Connect Schoaid's services

No provider secrets are checked into the repository. Fill `backend/.env` and `website/.env.local` privately. Do not copy backend credentials into website or mobile public variables.

## Configuration overview

From `backend/`, run `npm run providers:check` to inspect required variable names and formats without making external requests. Admin → Integrations shows the same configuration state and the callback URLs for the configured website origin. These checks never print secrets. **Configured** is not a claim that a provider has approved the account or that live transactions have passed.

Set `BETTER_AUTH_URL` to the website origin and `SITE_URL` in `website/.env.local` to that same public origin. `BACKEND_URL` is the server-to-server Hono origin. The website reads the operator and support settings on the server. In Docker Compose, `website/.env.local` is supplied to the running website; do not set its `BACKEND_URL` to localhost inside the container—use `http://backend:4000`.

## Sign-in and email

- Register the Google and Facebook callback URLs shown in Integrations. Set both ID and secret for a provider. Confirm consent-screen/app access for the intended audience in the provider account.
- Register the Telegram OIDC callback. New Telegram accounts need email verification; keep Resend configured for that flow.
- Verify the sending domain with Resend, set `RESEND_API_KEY` and `MAIL_FROM`, and send to an address you control. Exercise email verification, email-code sign-in, and password recovery. A reset link expires after 30 minutes, is single-use, and revokes existing sessions when redeemed.
- If enabling passwords in production, set `EMAIL_PASSWORD_LOGIN=true`. Social and email-code sign-in remain separate options. Recovery uses Better Auth's own token and password APIs, not an application-owned password table.

## Payments

- Use Stripe test credentials and a recurring test price first. Register the signed webhook at `/api/auth/stripe/webhook`. Verify checkout, renewal, cancellation, a full refund, and a dispute in the provider sandbox. Regional prices must match their Stripe amount, currency, and recurrence.
- Obtain the merchant configuration and approved endpoints from Ethio telecom. Register `/api/v1/webhooks/telebirr`, configure RSA keys, and validate the direct adapter against that assigned merchant environment. Provider variations cannot be confirmed from empty credentials. Telebirr prepaid purchases do not imply recurring merchant support.
- Set the manual Telebirr recipient, amount in ETB minor units, and duration. A reviewer must compare the transfer with the merchant statement. OCR extracts text; it does not certify whether a payment is real. Blurry, missing, and uncertain evidence requires authorized review.
- Confirm the actual commercial price, review allowance, refund policy, and support contact before taking live payments. Current starter allowances are editable in Billing management.

## Files and receipts

- Select `AWS_MODE=true` for S3 or `false` for R2. Set the selected private bucket and credentials; S3 can use an IAM role instead of static access keys. Keep credentials for both providers if older files exist in both.
- Keep the bucket private. Allow the deployed website origin to PUT objects with `Content-Type` and `If-None-Match`; allow those headers in CORS. Do not use a public bucket for receipts or review documents.
- Configure authenticated file scanning. The Compose stack includes the scanner and ClamAV; real antivirus operation still needs to be confirmed in the deployed environment.
- Set `GOOGLE_VISION_API_KEY` only if receipt text extraction is desired. Verify enabled API access, key restrictions, and quota in that Google account.

## Content, discovery, and help

- Apply migrations, then run `npm run db:seed` and `npm run db:seed-services`. Existing edited content is preserved. Review scholarship sources and publish through Editorial review. See [the source review](source-review.md) for the 20 starter records and the sources that could not be read.
- Run `npm run worker` continuously as a separate process. `DISCOVERY_INTERVAL_DAYS=7` or `14` sets the interval. `npm run discovery:scan` requests an immediate source check. Retries and repeat runs do not bypass editorial publication.
- Set `XKIRO_API_KEY`, and optionally the base URL, model, and daily request budget. Public help retrieval still works when generation is absent or unavailable. The chatbot chunk loads only when the user opens it on Help.
- Run `npm run help:evaluate` against a prepared database to check bilingual retrieval, fallback links, and unrelated questions. Add `-- --generate` only when you want to exercise the real configured model. This operator command refreshes the published help index; it does not publish drafts. The result checks source selection and bounded replies, not a human judgment of every generated claim.

## Public policies

Set `SUPPORT_EMAIL`, `OPERATOR_NAME`, and `POLICY_EFFECTIVE_DATE` in the website environment. Choose `REFUND_POLICY=before-review` or `unused-7-days` only after deciding the commercial policy. Leave `LEGAL_PAGES_APPROVED=false` until the policy text, business details, retention periods, applicable legal terms, and translations are reviewed. Draft policy pages are labeled, excluded from the sitemap, and marked noindex. This configuration does not certify legal compliance.

No support address, company identity, refund eligibility decision, provider approval, or live payment result is invented by the application.

Knowledge indexing, worker heartbeat, job retry controls, and the Discovery review pages are described in the README under Knowledge and automation administration. Manage the discovery schedule in Admin / Automation / Schedules.
