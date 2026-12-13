# Sign-in and teaching media

## Authentication
The mobile auth client sends the same `escholar://` native request origin as the product API client. This prevents Expo Go's transport URL from becoming the auth origin for email/password or email-code requests. The app keeps cookie/session handling in Better Auth's Expo client.

Social authentication requires a Schoaid development or standalone build, whose installed app can receive `escholar://sign-in`. Expo Go shows a helpful explanation before opening provider consent; it cannot reliably handle the app's custom return scheme. Email sign-in remains available in Expo Go.

Backend `BETTER_AUTH_URL` is the website origin used for provider callbacks. `AUTH_TRUSTED_ORIGINS` accepts additional exact HTTP(S) origins separated by commas; production values must use HTTPS. Railway's `RAILWAY_PUBLIC_DOMAIN` is also included as an exact trusted API origin. The backend continues rejecting other origins. Do not add broad Expo URL patterns to production.

For the current deployments, use the website origin `https://schoaid-production-6bf64ce0.up.railway.app` and API origin `https://schoaid-production.up.railway.app`. Register the website's `/api/auth/callback/google` and `/api/auth/callback/facebook` with the corresponding providers. Keep the website auth proxy forwarding to the correct API.

After deploying the backend/website updates, build and install the development client:
```sh
cd mobile
npx eas-cli build --profile development --platform android
npx expo start --dev-client --clear
```
Use the corresponding iOS development build for an iPhone. The existing store/direct profiles remain unchanged. Rebuild native development clients after adding react-native-webview.

## Media editing
Guides and roadmaps have media list/detail pages with search, sorting and numbered pagination. On Add, choose Upload a file or YouTube video. Save a new guide draft before adding its media. You can preview a YouTube link, save it, then attach it to a step alongside uploaded images, PDFs or videos.

Backend validation accepts single-video HTTPS YouTube watch, share, Shorts, live and embed URLs. It stores a video ID and generates a canonical privacy-enhanced embed URL. It never accepts arbitrary iframe markup or fetches a supplied external URL. Basic embedding does not require a YouTube API key. Embedding must be allowed by the video owner.

Migrate with `npm run db:migrate` from backend before deploying the new code. Migration 0017 extends the existing media records with a source type and guide scope, and adds guide-step attachments. Existing uploads remain upload records. Storage selection and scanning still use the existing S3/R2 adapter and worker. YouTube assets do not enter the upload/scanning pipeline.

Existing catalog and roadmap media permissions authorize editing. The API checks that every attachment belongs to its guide/roadmap. Premium guide/roadmap bodies and playback are checked on the backend. Media referenced by published revisions is immutable; add a replacement rather than changing history. Referenced assets cannot be deleted. Unreferenced expired/deleted assets are handled by the existing bounded worker cleanup.

Unlisted YouTube videos can be watched and reshared by anyone with the link. Schoaid restricts access to its Premium pages, but YouTube links do not provide private-file protection. Use private uploads when that distinction matters.

Players load only on request. The website uses a responsive iframe. Mobile uses a WebView only for the official YouTube player; the rest of the app remains native. Uploaded videos continue using native expo-video playback. Captions/transcripts and image annotations remain available.

## Verification
49 focused integration checks passed using temporary accounts/content: native email origin handling, Google sign-in initiation, rejected origins/URLs, guide/roadmap media CRUD, scoped playback, Premium gating, published-media immutability, roadmap duplication and upload reservation. The fixture data was removed. No provider consent or actual file uploads were performed.

Backend, website and mobile TypeScript checks passed. Android/iOS JavaScript exports passed after adding the player. Website sign-in was visually checked in English/dark desktop and Amharic/light at 390px, with all provider icons loaded and no horizontal overflow.

Signed-device OAuth return, native fullscreen playback, and videos with region/embedding restrictions still require device/provider checks. The code changes must be deployed before the hosted API and website gain the new media endpoints.
