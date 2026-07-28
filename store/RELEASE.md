# EvilCheck 1.0.0 — release checklist

Everything in this folder is ready to upload. Follow the steps in order; nothing here needs code changes.

- **Version**: 1.0.0
- **iOS build**: `CURRENT_PROJECT_VERSION = 100`, `MARKETING_VERSION = 1.0.0`
- **Android build**: `versionCode 100`, `versionName "1.0.0"`
- **Bundle / application id**: `fr.onlinecreation.evilcheck` (unchanged — this is an update, not a new app)

---

## 1. Build

```bash
npm install
npm run verify        # lint + typecheck + 147 unit tests + production build
npm run sync          # build + copy into android/ and ios/
```

`npm run sync` runs `cap sync`, which also runs `pod install` for iOS. That step was skipped in the
environment where this release was prepared (no CocoaPods there), so **the first `cap sync` on your Mac
will install the pods for the new plugins** — expect it to take a minute.

### iOS

```bash
npx cap open ios
```

In Xcode: select **Any iOS Device**, then **Product > Archive**, then **Distribute App > App Store Connect**.

Two things to check once, because the project file could not be edited safely from outside Xcode:

1. **Add `ios/App/App/PrivacyInfo.xcprivacy` to the App target.** The file exists on disk but is not yet
   referenced by the Xcode project. Drag it from Finder into the `App` group in the Xcode navigator, tick
   the **App** target, and it will be bundled. It declares "collects nothing, no tracking" and removes the
   App Store Connect privacy-manifest warning. The app builds and ships fine without it.
2. **Signing**: the team is already set (`83Q3PFN6L2`) with automatic signing.

### Android

```bash
npx cap open android
```

In Android Studio: **Build > Generate Signed App Bundle**, pick `OnlineCreation.keystore`, release, and
upload the resulting `.aab`.

The Android project was regenerated from the Capacitor 8 template: `compileSdk`/`targetSdk` 36,
`minSdk` 24, AGP 8.13, Gradle 8.14.3, JDK 21. Google Play has required `targetSdk` 35 or newer since
August 2025, so the old `targetSdk 33` would have been rejected outright.

---

## 2. Upload the listing

Copy blocks live in [`listings/`](listings/) — one file per language, each with the exact field names and
character counts for both stores. Every field has been checked against its limit.

| Language | File | Priority |
| --- | --- | --- |
| English | `listings/en.md` | primary |
| French | `listings/fr.md` | primary |
| Spanish | `listings/es.md` | optional |
| Dutch | `listings/nl.md` | optional |

German and Italian are shipped *in the app* but have no store copy yet; leaving those storefronts on the
English listing is fine.

## 3. Upload the screenshots

Everything under [`out/`](out/) is final, at the exact pixel sizes the stores validate against.

```
out/app-store/iphone-6.9/{en,fr}/   1290x2796   5 screenshots   (required)
out/app-store/ipad-13/{en,fr}/      2064x2752   5 screenshots   (required: the app is universal)
out/play-store/phone/{en,fr}/       1290x2796   5 screenshots   (required, min 2)
out/play-store/tablet-10/{en,fr}/   2064x2752   5 screenshots   (required for the tablet listing)
out/play-store/listing/             feature graphic 1024x500 (en, fr) + icon 512x512
```

The App Store only asks for the 6.9" iPhone and 13" iPad sets and scales them down for every other
device, so those four folders cover the whole submission.

To regenerate after a UI change:

```bash
npm i -D playwright        # not a project dependency; only needed for this
npm run build
node store/capture.mjs     # real in-app captures, API stubbed from store/fixtures/
node store/compose.mjs     # composes the marketing screenshots into store/out/
```

Copy for the screenshots lives in [`slides.json`](slides.json) — edit the headlines there and re-run
`compose.mjs`; no need to re-capture.

The products shown in the screenshots are deliberately fictional (`Choco Hazelnut Spread`, `Sparkling
Cola`, `Organic Green Lentils`). Real brands in store screenshots are a trademark risk and Apple does
flag them.

---

## 4. App Store Connect answers

**Age rating**: 4+. No objectionable content, no user-generated content, no unrestricted web access
(external links open in the system browser, which is fine).

**App privacy — "Data Not Collected"**. Say no to every category. Justification, if asked:

> EvilCheck has no account system, no analytics and no advertising SDK. The only network request it
> makes is a public, unauthenticated GET to the Open Food Facts API containing the barcode the user
> looked up. Scan history and the product cache are stored on the device and never transmitted.

**Export compliance**: already answered in `Info.plist` via `ITSAppUsesNonExemptEncryption = false`, so
App Store Connect will not ask on every build. The app uses only standard HTTPS.

**Third-party content**: product data comes from Open Food Facts under the Open Database License (ODbL).
The attribution and a link to the source are shown on every product page, which is what the licence
requires.

**Notes for the reviewer** (paste into the Review Notes field):

```
No account or login is needed — the app opens straight into the scanner.

To test without a physical product, tap "Or type the barcode" on the home screen and enter
3017620422003 (a widely stocked product present in the Open Food Facts database).

The camera permission is used only to read barcodes. If it is denied, the app explains why scanning
is unavailable, offers a shortcut to the system settings, and lets the user type the barcode instead.

Product data comes from the public Open Food Facts database (openfoodfacts.org) under the Open
Database License; attribution is displayed on every product page.
```

## 5. Google Play answers

- **Data safety**: no data collected, no data shared. Data is not encrypted in transit *by the app* beyond
  standard HTTPS, and there is no data deletion request flow because there is no account.
- **Content rating questionnaire**: everyone / PEGI 3. No violence, no user content, no purchases.
- **Ads**: none.
- **Target audience**: 13+ (avoids the extra Families-policy requirements; the app is not aimed at children).
- **Permissions declaration**: `CAMERA` only, for barcode scanning. Both camera features are declared
  `required="false"` so the app stays installable on devices without a camera.

---

## 6. Known follow-ups

Not blockers for this release, listed so they are not forgotten:

- The privacy manifest still needs to be added to the Xcode target (step 1).
- German and Italian store listings are not written.
- `@vue/test-utils` pulls in a `js-beautify` chain with a known DoS advisory. It is a dev dependency only
  and never ships in the app; it will clear itself when test-utils updates.
- The Open Food Facts API could not be reached from the environment where this release was prepared, so
  the client was written against the documented v2 contract and unit-tested against stubbed responses
  rather than a live call. **Scan one real product on a device before submitting** — that is the one
  check that could not be performed here.
