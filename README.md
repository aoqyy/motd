# motd · message of the day

A local-first ambient dashboard for a second monitor, with a working terminal. MOTD runs as a static site with no build step or runtime JavaScript dependencies.

![MOTD 2.0 trailer showing the four presets and fullscreen Wave](docs/black_trailer.gif)

## Run MOTD

Open `index.html` directly for a quick local preview. Serve the repository on localhost to test offline mode and installation.

```sh
npx http-server . -a 127.0.0.1 -p 8000
```

Open [MOTD on localhost](http://127.0.0.1:8000/). The same files can be served over HTTPS from a GitHub Pages project subdirectory.

MOTD starts in Idle. Use the mode buttons or type `mode study`, `mode gaming` or `mode dev`. **Edit modes** opens the layout editor for creating, duplicating, renaming, and deleting custom modes, resetting presets, and changing widgets and their sizes. **Settings** covers appearance, startup mode, saved data and backups.

| Preset | Composition |
| --- | --- |
| [Idle](docs/screenshots/idle.png) | Large local clock, Orbit, upcoming milestones and compact weather |
| [Study](docs/screenshots/study.png) | Large milestone countdowns, the prototype’s Wave, a scratchpad and time progress |
| [Gaming](docs/screenshots/gaming.png) | Large Vortex, compact clock, quick links and milestones |
| [Dev](docs/screenshots/dev.png) | GitHub releases, a 3D ASCII torus, compact clock and optional contribution activity |

### Widgets

- **World Clock** offers digital and flip displays, 12- or 24-hour time, optional seconds, additional IANA time zones such as `Asia/Tokyo`, and fullscreen.
- **Milestones** show dated events, countdowns, descriptions and overdue states. Use Settings to edit events or restore completed ones. The archive is also available as a widget option.
- **ASCII** offers Orbit, Wave, Vortex, Torus, Wireframe Cube, Terrain and Fireflies. Configure speed, characters, density, quality, brightness and intensity per mode. Use **Expand** for fullscreen, **Collapse** or Escape to exit, and **Pause** to hold a frame.
- **Release Radar** fetches the latest published release for each public GitHub repository on a local watchlist. The widget editor controls the watchlist, refresh interval and description display.
- **GitHub Activity**, **Weather**, **Scratchpad**, **Quick Links** and **Time Progress** are optional. Scratchpad edits save locally as you type. Weather, releases and activity can show cached data when offline.

## Terminal

```text
C:\guest\motd> yt lofi hip hop
```

| Command | Action |
| --- | --- |
| `g`, `gh`, `yt`, `w`, `r`, `ani` + query | Search Google, GitHub, YouTube, Wikipedia, Reddit or AniList |
| `github`, `example.com`, or any other text | Open a saved link, open a URL, or search using the default engine |
| `add 2026-12-25 exam`, `add +3 report` | Add a milestone on a date or in N days |
| `done exam`, `undo` | Complete the matching milestone or restore the most recently completed one |
| `prefix list`, `prefix add so https://stackoverflow.com/search?q=%s`, `prefix rm so` | Manage search prefixes. Custom prefixes can override built-in searches |
| `activity aoqyy`, `weather tokyo`, `name guest` | Set a GitHub username, weather city or display name |
| `mode list`, `mode Study`, `widget list` | List or switch modes and list the active widgets |
| `fullscreen ascii`, `fullscreen clock`, `ascii pause`, `ascii resume` | Control fullscreen and animation |
| `settings`, `help`, `clear` | Open settings, show help or clear output |

Press ↑ or ↓ for history, Tab or → to accept a suggestion, Ctrl+Enter (⌘+Enter on macOS) to open the result in a new tab, or Escape to clear the line. Typing on the dashboard focuses the terminal while other controls keep their own keyboard behavior.

## Install and start with Windows

1. Open a supported HTTPS or localhost instance in Microsoft Edge. Use **Install** in MOTD if shown, the address-bar install icon, or **Settings and more → More tools → Apps → Install this site as an app**. Chrome also offers installation from its address bar or app menu.
2. In Edge, open `edge://apps` and select **Details** for MOTD. Choose **Create Desktop shortcut** if you want a shortcut. [Microsoft Edge app installation and shortcuts](https://support.microsoft.com/en-us/edge/install-manage-or-uninstall-apps-in-microsoft-edge)
3. Turn on **Auto-start on device login** from the app’s Edge details. To use a shortcut with Windows Startup instead, press Win+R, enter `shell:startup`, and copy the app shortcut into the folder. [Windows startup applications](https://support.microsoft.com/en-us/windows/experience/startup-boot/configure-startup-applications-in-windows)
4. Open the standalone window, drag it to the second screen or move it with Win+Shift+Left/Right, then size it for the monitor. Windows and the browser manage window placement, so reconnecting a monitor or updating the browser can change the position. MOTD restores the last-used mode by default.

Open the app online once to cache its shell. Afterwards, the dashboard, terminal commands and editing work offline. Searches and outbound links still require a network connection. When a new shell is available, closing all MOTD windows lets the updated service worker activate.

## Privacy, migration and backups

Your profile, milestones, links, search prefixes, modes, notes, settings and command history are stored in the browser. At the same URL and in the same profile, MOTD 2 reads existing MOTD or Start data automatically and keeps the original records as a migration fallback. Use **Settings → Export JSON** and **Import JSON** to move between browser profiles or origins. Backups include dashboard content and settings. Command history and caches are browser-local.

Weather requests send the configured city or its coordinates to [Open-Meteo](https://open-meteo.com). Contribution requests send the configured username to [github-contributions-api](https://github.com/grubersjoe/github-contributions-api). Release Radar requests public repository names from the [GitHub Releases API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release). These requests run while the corresponding widgets are active. JetBrains Mono is bundled under the [SIL Open Font License](assets/fonts/OFL.txt).

## Development

- [Architecture and storage](docs/architecture.md)
- [Verification](docs/verification.md)
- [MOTD 2.0 release notes](docs/release-notes-v2.md)

Game Radar, Now Playing, system telemetry, network monitoring and RSS remain future integrations. The dashboard renders the configured public data or reports when a source is unavailable.

[MIT license](LICENSE)
