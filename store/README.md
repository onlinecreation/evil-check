# Store kit

Everything needed to submit EvilCheck to the App Store and Google Play.

| Path | What it is |
| --- | --- |
| `RELEASE.md` | The checklist. Start here. |
| `listings/` | Listing copy per language, with character counts checked against both stores. |
| `out/` | **Upload these.** Final screenshots at every required size, plus the Play feature graphic and icon. |
| `slides.json` | The screenshot copy. Edit here, then re-run `compose.mjs`. |
| `capture.mjs` | Captures real in-app screens through a headless browser, with the API stubbed. |
| `compose.mjs` | Turns those captures into the marketing screenshots in `out/`. |
| `captures/` | Raw in-app captures — intermediate output of `capture.mjs`. |
| `fixtures/` | Fictional products used by the captures, in Open Food Facts' response shape. |

Regenerating after a UI change:

```bash
npm i --no-save playwright   # not a project dependency; only needed for these scripts
npm run build
node store/capture.mjs
node store/compose.mjs
```

The scripts use the locally installed Google Chrome (`PLAYWRIGHT_CHANNEL`, default `chrome`), or the
browser at `CHROMIUM_PATH` if set. `STORE_LOCALES=en` regenerates English only and leaves the other
languages untouched.
