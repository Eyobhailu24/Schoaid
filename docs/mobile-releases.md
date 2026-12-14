# Mobile releases and website downloads

## Current project
Expo project: @eyobhailu2/e-scholar, project ID 0fef2d19-abae-4e01-935f-d5c9ff36da25.
The Android direct build produces an APK. The Android store build produces an AAB. iOS store builds produce an IPA, installed through TestFlight/App Store.

The backend and website public URLs are configured on Expo's preview and production environments. EAS manages signing credentials. No keystores, Apple certificates or private keys belong in the release folder or Git.

## First Android release
Version 1.0.0 (Android build number 2) was built successfully with EAS build `137a0291-2d8d-432a-b8d5-92faaf8ef8af`. The signed direct APK is saved at `releases/mobile/1.0.0/android/schoaid-1.0.0.apk` (104,711,674 bytes). Its SHA-256 is `680708cf3afe7471d7d3cf183687b084098ddd525f6103ae2546308108371ce8`.

The real APK was uploaded through the storage adapter and its release metadata was published to the configured database. The local website proxy returned a 302 download redirect; the signed storage URL returned the expected APK bytes and attachment filename. This initial cloud build used a local source snapshot with uncommitted release configuration changes; future tagged releases should use committed source.

## Local release files
Run commands from mobile:
```sh
npm run release:build -- --platform android --profile direct
npm run release:ios
npm run release:collect -- --build YOUR_FINISHED_ANDROID_BUILD_ID --build YOUR_FINISHED_IOS_BUILD_ID
```
The iOS command is interactive so the Apple Developer account owner can complete sign-in and verification privately in their terminal. An iOS store build cannot proceed until a distribution certificate/provisioning profile is configured.

The collector downloads only finished EAS artifacts and creates:
```text
releases/mobile/1.0.0/
  android/schoaid-1.0.0.apk
  android/schoaid-1.0.0.aab  (when a store Android build is collected)
  ios/schoaid-1.0.0.ipa
  release.json
```
A build that is unavailable is not replaced with a placeholder file. Each manifest records the EAS build ID, source commit, app/build versions, native runtime, size and SHA-256. The folder is ignored by Git. Re-running collection for the same artifact is safe; a different artifact cannot overwrite an existing version's file.

## Publishing downloads
Apply backend migration 0018 before using the release API. From backend:
```sh
npm run mobile:publish -- --manifest ../releases/mobile/1.0.0/release.json --dry-run
npm run mobile:publish -- --manifest ../releases/mobile/1.0.0/release.json
```
To publish the iPhone installation link as well:
```sh
npm run mobile:publish -- --manifest ../releases/mobile/1.0.0/release.json --ios-url https://testflight.apple.com/join/YOUR_INVITE
```
After App Store approval, use the real apps.apple.com URL instead. An optional --google-play-url publishes the Android store listing when the AAB is collected.

The publisher validates the manifest, file paths, archive signatures, byte lengths and checksums before uploading via the existing S3/R2 adapter. AWS_MODE explicitly selects new writes; existing artifacts are downloaded from their recorded provider. It streams large files without holding an entire binary in memory.

The public GET /api/v1/mobile/releases endpoint exposes only published release metadata and installation links. GET /api/v1/mobile/releases/:id/download redirects to a short-lived signed APK download with a useful filename. Store IPA/AAB archives are not exposed as sideload downloads. iOS stays unavailable until a valid official installation link is supplied.

The website routes /en/download and /am/download read that metadata with a 60-second cache. Navbar and footer links lead there. Pending and unavailable states do not offer broken download links. Deploy the backend and website code changes so the hosted page can use these endpoints.

## Release automation
GitHub Actions files:
- checks.yml: isolated TypeScript checks for each standalone project on pushes to main and pull requests.
- mobile-release.yml: manual run or mobile-v* tag; builds Android APK, Android AAB and iOS IPA in parallel, collects successful artifacts and uploads a combined downloadable workflow artifact. It publishes release storage/metadata in a separate job.
- mobile-update.yml: explicit compatible-update publication for direct or store.

Before a release, update expo.version in mobile/app.json, commit the source, then push a matching tag such as mobile-v1.0.1. Failed platform builds do not prevent collecting artifacts from the platforms that succeeded. Nothing triggers a public App Store release; Apple submission/review remains a separate step.

Configure these GitHub repository secrets to enable the workflow:
- EXPO_TOKEN: an Expo access token authorized for this project.
- RELEASE_DATABASE_URL: a database connection that can publish app.mobile_releases.
- For R2: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PRIVATE_BUCKET.
- For AWS: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_S3_PRIVATE_BUCKET; use an appropriate CI identity configuration if replacing long-lived access keys.

Repository variables: RELEASE_AWS_MODE (true or false), AWS_REGION when applicable, IOS_INSTALL_URL when TestFlight/App Store is available, and GOOGLE_PLAY_URL when available. Do not paste these secrets into chat or commit them. Store credentials must first be configured in Expo for non-interactive builds. This session creates workflow files; GitHub secrets must be configured in the repository before they can run successfully.

## Updating installed apps
A source push does not alter files already downloaded or installed. Release tags generate new versioned archives. Users update store apps through their store, or install a newer signed direct APK from the download page.

expo-updates is configured with separate direct/store channels. The fingerprint runtime policy prevents delivering JavaScript to incompatible native code. Compatible JS/style/asset fixes can be published:
```sh
npm run release:update -- --distribution direct --message "Application screen fixes"
npm run release:update -- --distribution store --message "Application screen fixes"
```
The command selects the corresponding Expo preview/production environment and distribution, preserving the payment UI. Updates are checked on app launch and normally applied on a later launch. New native dependencies, permissions and SDK changes require a new binary. Backend content remains API-owned.

## Current iOS prerequisite
The owner has not enrolled in the Apple Developer Program yet. No signed iOS IPA or TestFlight/App Store installation link has been generated. After enrollment, run `npm run release:ios` from `mobile` and complete Apple sign-in privately in the local terminal. Collect the successful build ID with `release:collect`, submit through App Store Connect, and publish the real TestFlight/App Store URL. The website keeps iPhone installation pending until that link is available.

## Verification limits
TypeScript checks passed for all three projects. Twenty-seven focused release checks passed, including numeric version ordering, unpublished/store archive download restrictions, manifest validation, checksums and path containment. English desktop and Amharic mobile website views were checked in light/dark themes, including reduced-motion behavior. The actual APK archive contains the expected Android files, native architectures and APK signing block; collecting it again preserves the existing artifact. Native installation, signed iOS builds and App Store/TestFlight availability require the corresponding device and Apple account. The build itself must finish before an APK/IPA is delivered.
