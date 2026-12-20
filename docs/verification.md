# MOTD 2.0 verification

The browser suite in `tests/acceptance.cjs` uses Playwright and a static server. The URL must end in a slash, matching the app’s scope. Playwright is a test dependency only.

```powershell
# Serve the parent folder to check the /motd/ project subdirectory.
npx http-server .. -a 127.0.0.1 -p 8765 -c-1
```

```powershell
# Run in a second terminal. Install the test tools outside the application.
$testTools = Join-Path ([System.IO.Path]::GetTempPath()) "motd-test-tools"
npm install --prefix $testTools playwright
node (Join-Path $testTools "node_modules/playwright/cli.js") install chromium
$env:NODE_PATH = Join-Path $testTools "node_modules"
node tests/acceptance.cjs http://127.0.0.1:8765/motd/
```

## Results

| Check | Result in Chromium on Windows |
| --- | --- |
| Layout and touch | All four modes passed at 390 × 844, 844 × 390, 768 × 1024, 1366 × 768, 1920 × 1080 and 3440 × 1440. Device pixel ratios from 1 to 3 were exercised. |
| Browser zoom | All modes and fullscreen were exercised at 100%, 125%, 150% and 200% using Chromium’s tab zoom. |
| Fullscreen | The clock and ASCII filled the viewport in native and fallback fullscreen. The ASCII grid grew, labels changed, and Escape returned to the dashboard. |
| Appearance and input | Light and dark themes, local JetBrains Mono, interface scaling, keyboard completion and history, touch controls and reduced motion were exercised. |
| Accessibility | axe-core reported zero WCAG A/AA rule violations in the Idle dashboard, Settings and the expanded Mode Editor. |
| Editing and storage | Both legacy data keys, terminal commands, custom mode creation and duplication, widget order and width, note persistence, v1/v2 imports and v2 export passed. Empty, unrelated, malformed and unsafe backups leave saved data intact. |
| APIs and offline | The app displayed real responses from Open-Meteo, GitHub Releases and the contributions API. Automated tests exercised stale cache labels, API errors, rate limiting, offline navigation and offline writes. |
| PWA | Chromium reported zero manifest and installability errors for the project subdirectory. The service worker loaded the shell offline after reload. |
| Animation session | Over 90 seconds at 1920 × 1080, the Gaming preset drew 969 frames, about 10.77 fps on the tested hardware. After 20 mode switches it drew about 10.5 fps. It drew zero frames during the hidden-page check and after the initial reduced-motion frame. |
| Scenes and media | All seven scenes produced distinct rendered frames. The 24.8-second trailer contains 372 frames at 1280 × 720, including footage of all four presets and the expanded Study Wave. |

The display scaling checks used browser device-pixel emulation. Windows login startup, monitor placement and install prompts on browsers other than Chromium were outside the browser run.
