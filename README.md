<p align="center">
  <img src="docs/banner.svg" alt="motd: message of the day" width="800">
</p>

<p align="center">
  <a href="https://aoqyy.github.io/motd/"><img src="https://img.shields.io/badge/demo-live-000?style=flat-square" alt="live demo"></a>
  <a href="https://github.com/aoqyy/motd/releases/latest"><img src="https://img.shields.io/github/v/release/aoqyy/motd?style=flat-square&color=000&label=release" alt="latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/aoqyy/motd?style=flat-square&color=000" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/vanilla-JavaScript-000?style=flat-square&logo=javascript" alt="vanilla JavaScript">
  <img src="https://img.shields.io/badge/runtime_dependencies-0-000?style=flat-square" alt="zero runtime dependencies">
  <img src="https://img.shields.io/badge/hosted_on-GitHub_Pages-000?style=flat-square&logo=github" alt="hosted on GitHub Pages">
  <a href="https://github.com/aoqyy/motd/commits/main"><img src="https://img.shields.io/github/last-commit/aoqyy/motd?style=flat-square&color=000" alt="last commit"></a>
</p>

<p align="center">
  <a href="#terminal">Terminal</a> ·
  <a href="#modes">Modes</a> ·
  <a href="#widgets">Widgets</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#usage">Usage</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

**m**essage **o**f **t**he **d**ay is a terminal-style dashboard for your second screen.
Run a command, check what’s coming up, or leave an ASCII scene in fullscreen.
Your settings, links and notes stay in your browser.

**[→ live demo](https://aoqyy.github.io/motd/)**

![motd 2.0 trailer](docs/black_trailer.gif)

## Terminal

The header is a real command line. Start typing on an empty part of the dashboard to focus it.

```text
C:\aoki\motd> yt lofi hip hop
```

| command | what it does |
| --- | --- |
| `g` `gh` `yt` `w` `r` `ani` + query | search Google, GitHub, YouTube, Wikipedia, Reddit or AniList |
| `github` · `example.com` · any other text | open a saved link, open a URL or search with the default engine |
| `add 2026-12-25 exam` · `add +3 report` | add a milestone on a date or in N days |
| `done exam` · `undo` | complete a milestone by title or restore the last completed one |
| `prefix list` · `prefix add so <url with %s>` · `prefix rm so` | list, add or remove custom search prefixes |
| `weather tokyo` · `activity aoqyy` · `name aoki` | set the city, GitHub username or display name |
| `mode study` · `mode list` · `widget list` | switch modes, list modes or list the current widgets |
| `fullscreen ascii` · `fullscreen clock` · `ascii pause` · `ascii resume` | expand a widget or control ASCII motion |
| `settings` · `help` · `clear` | open settings, show help or clear output |

- `Tab` or `→` accepts a dim inline suggestion. `↑` and `↓` walk through history.
- `Ctrl+Enter` (`⌘+Enter` on macOS) opens a result in a new tab. `Esc` clears the line or exits fullscreen.
- Custom prefixes can override built-in searches, for example `prefix add g https://duckduckgo.com/?q=%s`.

## Modes

- **Idle** puts a large clock next to Orbit, with upcoming milestones and weather. [Screenshot](docs/screenshots/idle.png)
- **Study** brings milestone countdowns, the Wave scene and a scratchpad together. [Screenshot](docs/screenshots/study.png)
- **Gaming** gives Vortex a larger canvas and keeps the clock and links in view. [Screenshot](docs/screenshots/gaming.png)
- **Dev** puts public GitHub releases next to a 3D ASCII torus and the activity grid. [Screenshot](docs/screenshots/dev.png)

Use **Edit modes** to create or duplicate a mode, add widgets, reorder them and change their sizes. MOTD remembers the last mode by default.

## Widgets

- **clock** shows local time or several time zones, with digital and flip styles and fullscreen
- **milestones** show dated events, countdowns and archived completions
- **ASCII** has seven scenes with fullscreen, pause and adjustable motion
- **release radar** follows the latest releases from public GitHub repositories
- **activity** shows a GitHub contribution grid for the past year
- **weather** shows the current conditions and the day’s forecast
- **scratchpad**, **quick links** and **time progress** can be added to any mode

**Settings** covers light and dark themes, interface scale, startup mode and JSON backups.

## Privacy

Profiles, milestones, links, notes and command history live in your browser’s `localStorage`. Weather requests use the city or its coordinates. GitHub widgets request the configured username and public repository names. The font is served with the app. [Open-Meteo](https://open-meteo.com) · [Contributions API](https://github.com/grubersjoe/github-contributions-api) · [GitHub Releases API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)

MOTD 2 reads saved MOTD and Start data from the same browser profile and URL. Use **Settings → Export JSON** to move your dashboard to another browser. Both v1 and v2 backups import, and empty or malformed files are rejected.

## Usage

1. Open MOTD in your browser. [Live demo](https://aoqyy.github.io/motd/)
2. Select a mode and set your city, links and milestones in **Settings**.
3. Pin it as a tab or install it as a standalone app. [Install and start with Windows](docs/installation.md)

For a quick local preview, clone the repo and open `index.html`. Use a localhost server to test installation and the offline shell. [Local setup](docs/installation.md#local-preview)

## Structure

```text
index.html        page layout, terminal and dialogs
style.css         base styles and themes
styles/           dashboard, widget and settings styles
app.js · core/    dashboard state, modes, widget lifecycle and fullscreen
terminal.js       commands, history and autocomplete
storage.js        migration, backups and local data
widgets/ · ascii/ dashboard widgets and procedural scenes
docs/             screenshots, installation and release notes
```

[Architecture](docs/architecture.md) · [Browser checks](docs/verification.md) · [Release notes](docs/release-notes-v2.md)

## Roadmap

- [x] terminal with custom search prefixes, history and suggestions
- [x] custom modes and configurable widgets
- [x] fullscreen ASCII scenes, scratchpad and Release Radar
- [x] standalone installation and offline dashboard
- [ ] Game Radar
- [ ] Now Playing and system telemetry

## Credits

[Open-Meteo](https://open-meteo.com) · [github-contributions-api](https://github.com/grubersjoe/github-contributions-api) · [JetBrains Mono](assets/fonts/OFL.txt) · [Shields.io](https://shields.io)

## License

[MIT](LICENSE)
