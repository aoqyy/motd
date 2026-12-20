# MOTD architecture

MOTD is a static application. Classic scripts at the end of `index.html` allow direct file previews. Relative paths support HTTPS hosting at a project subdirectory.

| Area | Files | Responsibility |
| --- | --- | --- |
| Application | `index.html`, `app.js`, `core/modes.js` | Application shell, state commits, preset layouts and configuration definitions |
| Dashboard | `core/registry.js`, `core/fullscreen.js`, `style.css`, `styles/` | Adaptive grid, widget lifecycle, appearance, native fullscreen and the in-page fallback |
| User controls | `terminal.js`, `settings.js`, `mode-editor.js` | Terminal, dashboard data, preferences, backups and draft-mode editing |
| Widgets | `widgets/` | Renderers and integration clients for each widget |
| ASCII | `ascii/engine.js`, `ascii/scenes.js` | Font-metric character grid, frame scheduling, scene sampling and torus depth buffer |
| Persistence | `storage.js`, `data.example.js` | Schema validation, migration, demo defaults and cache utilities |
| Installation | `manifest.webmanifest`, `service-worker.js`, `pwa.js`, `assets/` | Manifest, icons, locally hosted type, install prompt and offline shell |

## Widget lifecycle

A widget factory receives a section and returns the lifecycle methods it needs. The registry mounts the active mode’s widgets in order, applies per-instance settings and sizes, and calls `destroy` for removed widgets. A mode has up to one instance of each widget type. The same type can have different settings in different modes. Widgets that remain mounted can reconfigure without rebuilding the dashboard.

Timed widgets suspend their intervals and abort request signals when hidden, removed or covered by a fullscreen widget. ASCII also checks whether its canvas intersects the viewport. It redraws on resize, appearance changes and font load. In motion, a configurable frame cap limits draws. Under reduced motion or pause the visible scene holds a frame.

The desktop grid has 12 columns, with validated spans and optional two-row widgets. Tablet layouts use two columns and mobile layouts use one. DOM order follows the mode’s widget order for keyboard and screen-reader navigation.

## Storage and backups

- `motd:v2` stores a version 2 state with the dashboard profile, modes, preferences, completed milestones and scratchpad. Each explicit save writes one JSON record before applying it to the page.
- If v2 data is missing, the app reads `motd:data` or `start:data`, normalizes valid fields, and writes a v2 record while retaining the source. It reads legacy weather and history keys where applicable.
- `motd:history` and the weather, geocoding, activity and release caches are separate. A failed network request can display cached content with a stale status. Dashboard backups exclude these caches and history.
- Unversioned v1 exports and v2 exports are accepted. Imports are validated before the single storage write. User and network text is rendered as text, and saved URLs accept HTTP or HTTPS.

## Offline shell

The service worker caches the application shell for its own registration scope. API clients own their caches and refresh policies. Update the shell asset list and bump `CACHE_NAME` whenever changing precached files in a subsequent release.
