# IMARA Mobile

This directory is the separate React Native / Expo application workspace. It is
being developed as an extension of the existing IMARA web and API applications;
it must not replace either application or introduce a second production data
store.

## Development status

**Phase 0 — repository, infrastructure, route, and feature audit: documented in
[PAGE_PARITY_CHECKLIST.md](./PAGE_PARITY_CHECKLIST.md).**

**Phase 1 — mobile foundation and authentication: implemented; native cookie
validation still pending.**

**Phase 2 — personal workspace: personal file/folder browsing, native preview and
download, public sharing, folder management, search, favourites, trash, and smart
file organization now use existing APIs. Personal and shared calendar screens are
connected to existing event APIs; real dashboard data remains incomplete.
Personal file rename and move are not supported by the current API.**

**Phase 3 — business workspace: shared-file storage and core team administration
are connected to existing APIs, including invitations, member lifecycle, member
activity, folder permission rules, and private file deliveries. Device and role-specific end-to-end
verification is pending; invitation acceptance and role management remain.**

**Phase 4 — productivity: calendars, reminders, approval workflows, typed/drawn
signature requests/signing, embedded PDF preview, and authenticated document sharing
are connected to existing APIs. Native touch/PDF rendering and role-specific device
verification remain.**

**Phase 5 — communications: live personal notifications, announcements, and
workspace REST chat are integrated. Chat refreshes by polling because the API
does not provide realtime transport.**

**Phase 6 — native/offline foundation: device notification permission and local
biometric checks, document capture, and a SQLite-backed local scan queue are
implemented. Native device validation remains pending.**

**Feature parity: continuing.** Public token routes and additional personal/account/productivity routes now exist, but live API/device verification and remaining public marketing, document tools, and native UI gaps are still incomplete.
website parity. Use [IMARA_MOBILE_PARITY.md](./IMARA_MOBILE_PARITY.md) for the
route/API/test matrix and [PAGE_PARITY_CHECKLIST.md](./PAGE_PARITY_CHECKLIST.md)
for interaction-level follow-up; sample-data screens are explicitly marked
Shell only.

- [System architecture report](./ARCHITECTURE.md)
- [Implemented API inventory](./API_INVENTORY.md)
- [Web-to-mobile page parity checklist](./PAGE_PARITY_CHECKLIST.md)
- [Full website route and feature parity tracker](./IMARA_MOBILE_PARITY.md)

The standalone Expo application now has Expo Router navigation, a typed API
client, TanStack Query, Zustand session state, and native sign-in, registration,
email verification, and password recovery screens. Registration preserves the
existing personal/business account choices and optional workspace/referral
fields. Authentication calls the existing `/api/v1` routes; no backend,
production database, web-app, or production configuration changes were made.
The persistent Explore tab links to the existing personal, business, productivity,
communications, account, and storage screens; workspace overview also links to the
shared calendar and approvals workflows.

The existing backend issues an HttpOnly session cookie, not an access token.
The app captures that cookie through a native cookie manager and keeps the
opaque session value in OS-protected Expo SecureStore. Authenticated requests
send it only as a `Cookie` header to the environment-configured API origin.
Native cookie behavior must still be verified in development builds on iOS and
Android before Phase 1 can be considered complete.

The communications screens use the existing `/notifications`,
`/announcements`, and workspace chat REST endpoints. The offline scanner can
queue document captures in the app-private document directory and SQLite, then
upload them through the existing scan endpoint when online. Server permissions
remain authoritative for upload. Device notification permission does not imply
remote push support: the backend has no device-token registration endpoint.
Offline document downloads, background uploads, and automatic sync are not
implemented by the current API contract.

## Running the mobile app

1. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the existing
   IMARA API base URL (including `/api/v1`) and `EXPO_PUBLIC_WEB_URL` to the
   existing website origin. Public file-share links use that website origin. If
   the backend uses a non-default session cookie name, also set
   `EXPO_PUBLIC_SESSION_COOKIE_NAME`.
2. Run `cd mobile && npm install`.
3. Build a native development client with `npx expo run:ios` or
   `npx expo run:android`. Expo Go is not supported because the native cookie
   manager is not bundled with it.
4. Start Metro with `npm start`.

For browser testing, start Expo web with `npx expo start --web --port 8084`.
Metro proxies `/api/v1` through the development server to `EXPO_PUBLIC_API_URL`,
so the browser uses the Expo origin and does not need production CORS changes.
Restart Expo after changing `.env` or `metro.config.js`. This proxy is development
only; native builds and production web exports continue to use the configured API
URL directly.

The API URL is runtime configuration, not a credential. Never put secrets in
`EXPO_PUBLIC_*` variables. EAS project linking/builds require an authorized
Expo account and are not configured yet.

## Mobile visual system

Shared colors, status tones, spacing, control sizes, and typography live in
`src/ui/theme.ts`. Use `src/ui/icons.tsx` for the shared icon family and the
`PageHeader`, `SectionHeading`, and `EmptyState` primitives in
`src/ui/components.tsx` for consistent screen hierarchy. Prefer neutral
surfaces, restrained brand-green accents, and divider-led lists over nested
cards. Keep actions at least 44 points high, preserve safe-area and keyboard
behavior in sheets, and check layouts at 320px as well as larger phone widths.

Authentication screens use NativeWind 4 with the shared `imara` Tailwind
palette. Global utilities are loaded through `global.css` and Metro; use
`className` for common layout and visual tokens, while retaining `StyleSheet`
for platform-specific or state-dependent styles.

## Current validation baseline

- `npm test --prefix mobile` — 37 tests pass across 12 suites.
- `npm run typecheck --prefix mobile` — passes.
- `npx expo install --check` — dependencies match SDK 58.
- `EXPO_PUBLIC_API_URL=... npm run export --prefix mobile` — iOS and Android
  JavaScript bundles pass. These are not signed native app builds.
- `cd mobile/android && ./gradlew :app:assembleRelease` — Android APK builds
  successfully. The generated APK is debug-signed and is not Play Store-ready.
- `npm run build --workspace @imara/web` — existing website build passes.

No Android device/emulator is attached. iOS simulators are available, but the
local iOS development build currently fails in `expo-modules-jsi` with Swift
strict-concurrency diagnostics; native rendering, cookie capture and live account
workflows have not yet been verified on a launched app. Expo EAS project linking,
signed builds and cloud builds are also pending because the workspace is not
logged into Expo and no `EXPO_TOKEN` is configured.

`npm audit --omit=dev` reports three moderate findings in Expo's transitive
`@expo/fingerprint`/`minimatch` build tooling. npm's proposed fix downgrades the
app from Expo SDK 58 to SDK 52, so that incompatible downgrade was not applied.

## Phases

1. Mobile foundation and authentication
2. Personal workspace
3. Business workspace
4. Signatures, approvals and reminders
5. Chat and notifications
6. Native functionality and offline support
7. Testing, security and production deployment

Each phase must include its changed files, backend changes (if any), test/build
results, unresolved limitations, and a check that the existing website still
builds. Do not describe a screen as complete until its real API operation and
permission behavior have been verified.

## Guardrails

- Keep the existing web app in `apps/web` and API in `apps/api`.
- The existing API/database/storage remain authoritative.
- Do not add a mobile-only production database or duplicate accounts.
- Do not change production configuration or weaken authentication/permissions.
- All API base URLs and secrets are environment supplied; never embed secrets.
- Expo/EAS native builds and physical Android/iOS device testing are required
  before calling platform features production ready.
- Do not modify `apps/web`; it is outside the mobile change scope.
