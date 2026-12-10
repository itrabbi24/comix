<div align="center">

<img src="branding/logo/comix-logo.svg" width="120" alt="Comix logo: Comi the comet's face">

# Comix Browser

**A calm, light and private web browser for Windows.**
Low on memory, no ads, no tracking — handy tools for everyone and real tools for developers.

[![Release](https://img.shields.io/github/v/release/itrabbi24/comix?color=6D5BFF&label=release)](https://github.com/itrabbi24/comix/releases/latest)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-3E63DD)](https://github.com/itrabbi24/comix/releases/latest)
[![License](https://img.shields.io/badge/license-MPL--2.0-8F82FF)](https://www.mozilla.org/MPL/2.0/)

**[⬇ Download Comix](https://github.com/itrabbi24/comix/releases/latest)** · [Features](#introducing-comix) · [Shortcuts](#keyboard-shortcuts) · [Build it yourself](#build-from-source)

Developed by **[rotexit](https://rotexit.com/)**

</div>

<p align="center">
  <img src="docs/screenshots/comix-rotexit.png" alt="Comix showing rotexit.com: tabs, address bar and buttons in one row, the page as a rounded card" width="920">
</p>

## Why Comix?

| | |
|---|---|
| 🪶 **Light on memory** | Tabs you haven't used for a while go to sleep and free their RAM. One click wakes them up. |
| 🛡️ **Private by default** | Built-in ad blocker, strict tracking protection, no telemetry and no sponsored content. |
| 🎨 **Calm to look at** | Flat, soft colours, tabs and address bar in one line, 12 built-in themes (6 dark, 6 light). |
| 🇧🇩 **Speaks Bangla** | The whole browser can be in Bangla, and phonetic typing works in any box: `ami` → `আমি`. |
| 🧑‍💻 **Two modes** | **General** for a simple browser, **Developer** for API Studio, Dev Tools and a playground. |

---

## Introducing Comix

### One line, one card
Tabs, the address bar and your buttons share a single row. The page sits on a rounded card, so there is more room for the web and less browser around it.

### The Comix menu
Click the grid button next to your profile. Search, Workspaces, Focus, Read later, Site notes, Screenshot, QR code, Bangla typing, Browser lock, Downloads, Themes and the Comi Run game are one click away. In Developer mode there is a **Developer** section with API Studio, Dev tools, Playground, Page report, Devices and Console.

<p align="center"><img src="docs/screenshots/comix-menu.png" alt="The Comix menu with tiles for everyday features and a Developer section" width="760"></p>

### Command Bar — <kbd>Ctrl</kbd> <kbd>K</kbd>
One box for everything: open tabs, history, bookmarks, Comix commands, themes, profiles, Read Later and web search. Start typing and press <kbd>Enter</kbd>.

<p align="center"><img src="docs/screenshots/comix-commandbar.png" alt="The Ctrl+K Command Bar listing tabs, commands and search" width="760"></p>

What you can type:

| Type | What happens |
|---|---|
| a tab or site name | jump to that tab or a page from your history |
| `dark`, `light`, `theme ocean` | change the look |
| `focus`, `sleep`, `workspace` | Focus Mode, put tabs to sleep, switch workspace |
| `screenshot`, `qr`, `note`, `later` | Screenshot & draw, QR code, site note, read later |
| `game` | play Comi Run |
| `json`, `base64`, `jwt`, `uuid`, `timestamp` | developer clipboard tools (Developer mode) |
| `mdn grid`, `npm react`, `gh repo`, `so error`, `caniuse dialog` | search the docs directly |
| `py`, `php`, `laravel`, `react`, `tw`, `dart`, `crates`, `pkg` | more docs: Python, PHP, Laravel, React, Tailwind, Flutter, Rust crates, Go packages |

### Welcome
The first screen: what Comix does, General or Developer mode, and **Import data** to bring bookmarks, passwords and history from Chrome, Edge and others.

<p align="center"><img src="docs/screenshots/comix-welcome.png" alt="The Comix Welcome page with features, mode choice and Import data" width="900"></p>

### New Tab
A clock, a search box, your own shortcuts, small chips for blocked ads, RAM in use and sleeping tabs, and an optional to-do list.

<p align="center"><img src="docs/screenshots/comix-newtab.png" alt="Comix New Tab with clock, search and shortcuts" width="900"></p>

### Comix Settings
Everything Comix-specific lives in **about:comix**, with a side menu and a search box (<kbd>Ctrl</kbd> <kbd>F</kbd>): RAM meter, Tab Sleep, the ad blocker and allowed sites, themes, data meter with a monthly limit, request rules, custom shortcuts, browser lock, profiles, language, and Backup & restore.

<p align="center"><img src="docs/screenshots/comix-settings.png" alt="Comix Settings page" width="900"></p>

### Downloads with Comix Turbo
A clean download manager with speed, time left, pause, resume, retry and filters. **Turbo** downloads big files in up to 8 parts at once (like IDM), can limit the speed, and sorts files into folders. Right-click a link → *Download with Comix Turbo*.

<p align="center"><img src="docs/screenshots/comix-downloads.png" alt="Comix Downloads with Turbo parts and speed" width="900"></p>

### Profiles
Keep work and personal life apart: each profile has its own logins, history and extensions, in its own window. Create, rename and delete them in Settings → Profiles, or from the profile button.

### Themes
Six dark themes (Aurora, Midnight, Ocean, Forest, Graphite, Ember) and six light ones (Daylight, Cloud, Mint, Sky, Rose, Sunset).

<p align="center"><img src="docs/screenshots/comix-themes.png" alt="The theme picker in Comix Settings" width="900"></p>

### More for everyone
- **Tab Sleep and RAM Guard** — background tabs sleep after 30 minutes (you choose), more when memory runs low.
- **Ad blocker** — blocks ad and tracker servers, with EasyList support and a per-site allow list.
- **Workspaces** and **Focus Mode** — tab groups you can switch, and a timer that blocks distracting sites.
- **Read Later** <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>R</kbd> and **Site Notes** <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>N</kbd>.
- **Screenshot & draw** — pen, highlight, arrows, boxes, text and blur, then copy or save.
- **QR code**, **Browser lock** with a PIN, **Battery Saver**, **data meter**.
- **Bangla typing** <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>B</kbd> and a full Bangla interface.

### Browser lock
Lock Comix with a PIN or password — <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>L</kbd> (or your own key). It can also lock by itself when you're away. The lock screen shows the time and your profile; **Forgot PIN?** removes the lock together with your private browsing data, keeping bookmarks and passwords.

<p align="center"><img src="docs/screenshots/comix-lock.png" alt="The Comix lock screen with clock and PIN box" width="900"></p>

### Friendly offline page and Comi Run
No internet? Comi tells you what to check — press <kbd>Space</kbd> to play **Comi Run**, a space game, right on the page. The page reloads by itself when you're back online.

<p align="center"><img src="docs/screenshots/comix-offline.png" alt="The Comix offline page with Comi and a Play Comi Run button" width="900"></p>
<p align="center"><img src="docs/screenshots/comix-game.png" alt="Comi Run, the offline game" width="900"></p>

### Quiet updates
When a new version is out, a slim row appears under the toolbar. Click **Update** and it downloads right there with a progress bar, then **Restart to update**. Or close it with × — nothing is installed without your click.

<p align="center"><img src="docs/screenshots/comix-update.png" alt="The slim update row under the toolbar" width="900"></p>

---

## For developers

Choose **Developer** mode on the Welcome screen (or later in Settings). The Comix menu then shows a Developer section.

### API Studio — `about:comix-api`
A Postman-style API client built into the browser. Requests go straight from Comix, so there are no CORS limits.

- Collections, history, and environments with `{{variables}}`
- Params table synced with the URL, headers, body (JSON / form / text), auth (Bearer, Basic, API key)
- Paste a cURL command to import it; copy any request as cURL, **fetch, Axios, Python or PHP** code
- Status codes explained in plain words, response search, preview for HTML and images, save to file
- Timeout, redirects and cookies settings · <kbd>Ctrl</kbd> <kbd>Enter</kbd> sends, <kbd>Ctrl</kbd> <kbd>S</kbd> saves

<p align="center"><img src="docs/screenshots/comix-api.png" alt="API Studio with a request and a JSON response" width="900"></p>

### Network inspector — `about:comix-network`
See every request a tab makes: status (with what it means), method, type, size and time. Filter by type or errors, open any request for headers, payload and timing, **send it again**, copy it as cURL, or **open it in API Studio** to change and resend.

<p align="center"><img src="docs/screenshots/comix-network.png" alt="Network inspector listing a page's requests" width="900"></p>

### Dev Tools — `about:comix-tools`
Page report (technologies, SEO and social preview, accessibility and contrast), JSON formatter, regex tester, fake data (BD/EN, JSON/CSV/SQL), localhost scanner, text diff, screenshot & draw, per-site CSS and a cookie viewer.

<p align="center"><img src="docs/screenshots/comix-tools.png" alt="Comix Dev Tools page" width="900"></p>

### JS Playground — `about:comix-play`
Write JavaScript, HTML and CSS and see the result and console output live. Snippets are saved.

<p align="center"><img src="docs/screenshots/comix-play.png" alt="The JS playground" width="900"></p>

### And
Device preview (`about:comix-devices`), Markdown preview (`about:comix-md`), request rules (block / redirect / add header), JS error badge, copy element as image/HTML/CSS, HAR recording, user-agent switcher, proxy switcher and copy as cURL.

---

## Keyboard shortcuts

| Keys | Action |
|---|---|
| <kbd>Ctrl</kbd> <kbd>K</kbd> | Command Bar |
| <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>L</kbd> | Lock Comix |
| <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>R</kbd> | Save this page for later |
| <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>N</kbd> | Note for this site |
| <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>B</kbd> | Bangla typing on/off |
| <kbd>Ctrl</kbd> <kbd>J</kbd> | Comix Downloads |
| <kbd>Ctrl</kbd> <kbd>T</kbd> / <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>T</kbd> | New tab / reopen closed tab |
| <kbd>Ctrl</kbd> <kbd>L</kbd> | Address bar |
| <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>P</kbd> | New private window |
| <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Delete</kbd> | Clear recent history |
| <kbd>F11</kbd> | Full screen |
| <kbd>F12</kbd> | Developer tools |
| <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>M</kbd> | Responsive design mode |
| <kbd>Ctrl</kbd> <kbd>U</kbd> | View page source |
| <kbd>Ctrl</kbd> <kbd>Enter</kbd> / <kbd>Ctrl</kbd> <kbd>S</kbd> | Send / save in API Studio |

You can change the lock key, or give Dev Tools, Screenshot & draw, Focus and Downloads their own keys in **Settings → Shortcuts**.

---

## Install
1. Download `Comix-x.y.z-Setup.exe` from **[Releases](https://github.com/itrabbi24/comix/releases/latest)**. A portable `.zip` is there too.
2. Run it and follow the steps.
3. On first start, pick **General** or **Developer** mode.

> **"Windows protected your PC"?** Comix is new and its installer is not code-signed yet, so Windows SmartScreen does not know it.
> Click **More info → Run anyway**. Every release is built from this public source code.

<!-- Code signing policy hidden: SignPath not used for now (user decided to keep it as before).
## Code signing policy
Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/) (planned, not active yet).

- Committers and reviewers: [itrabbi24](https://github.com/itrabbi24)
- Approvers: [itrabbi24](https://github.com/itrabbi24)
- Only release builds made from this repository by GitHub Actions are signed.

-->
**Privacy:** Comix sends no telemetry. It only connects to other services when you use them, and to
`https://rotexit.com/comix/update.json` to check for updates (can be turned off in `about:comix`).

## Build from source
Comix is built on the Gecko engine. You need Windows, about 40 GB of free disk space and [MozillaBuild](https://wiki.mozilla.org/MozillaBuild).

```powershell
powershell scripts/fetch-engine.ps1   # first time: downloads the engine source
powershell scripts/apply.ps1          # copies Comix files and patches onto the engine
powershell scripts/build.ps1          # full build (hours the first time; -Faster for UI-only changes)
powershell scripts/package.ps1        # makes the installer and zip in dist/
```

| Path | What's inside |
|---|---|
| `src/browser/comix/` | Comix pages (Settings, New Tab, Downloads, API Studio, Dev Tools, Help, game…) and browser features |
| `src/themes/` | The 12 built-in themes |
| `src/branding/comix/` | Branding and default preferences |
| `branding/` | Logo, Comi mascot and generated icons |
| `scripts/` | Fetch, apply, build and package scripts |
| `ROADMAP.md` | Planned and finished features |

## License
Comix code is available under the [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/).
The Comix name, logo and the Comi mascot are by rotexit.

<div align="center"><sub>Made with care by <a href="https://rotexit.com/">rotexit</a></sub></div>
