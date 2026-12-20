# MOTD v2.0.0

MOTD now opens as an ambient dashboard with four compositions. Idle emphasizes the clock and Orbit. Study brings milestone countdowns forward and uses Wave. Gaming features a large Vortex. Dev shows public GitHub releases alongside a rotating 3D torus.

- Use **Edit modes** to create, duplicate and rename modes, configure widgets and choose their size and order.
- Choose from seven procedural ASCII scenes. The clock and ASCII support native fullscreen and an in-page fallback with Escape to exit.
- Edit milestones with descriptions, archive completed events and restore them with `undo` or Settings.
- Keep a locally autosaved scratchpad and follow public GitHub releases using a configurable watchlist.
- Install MOTD as a standalone web app on supported browsers. The app shell, settings and terminal commands are available offline, with cached integration data marked when stale.
- Existing MOTD and Start dashboard data and history carry forward on the same origin. JSON backups support the v2 layout and continue to accept v1 exports. Imports reject empty objects and files without backup fields before replacing saved data. [Issue #1](https://github.com/aoqyy/motd/issues/1)

## Updating

Open MOTD at the same address in the same browser profile to bring over existing data. You can export a JSON backup from Settings before upgrading or use that backup to move to a different browser. Close all MOTD windows if an installed copy is waiting to update.

Game Radar, Now Playing, hardware telemetry, Network Monitor and RSS are deferred. The browser and Windows handle startup and window placement. [Installation guide](installation.md)
