<div align="center">

<img src="branding/logo/comix-logo.svg" width="112" alt="Comix logo">

# Comix Browser

**A calm, light and private web browser for Windows.**
Low on memory, no ads, no tracking — with handy tools for everyone and real tools for developers.

[![Version](https://img.shields.io/badge/version-1.6.0-6D5BFF)](https://github.com/itrabbi24/comix/releases/latest)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-3E63DD)](https://github.com/itrabbi24/comix/releases/latest)
[![License](https://img.shields.io/badge/license-MPL--2.0-30A46C)](https://www.mozilla.org/MPL/2.0/)

**[⬇ Download Comix](https://github.com/itrabbi24/comix/releases/latest)** · [What's new](#whats-new-in-16) · [Build it yourself](#build-from-source)

Developed by **[rotexit](https://rotexit.com/)**

</div>

---

<p align="center">
  <img src="docs/screenshots/comix-rotexit.png" alt="Comix showing rotexit.com: tabs, address bar and buttons in one row, the page as a rounded card" width="900">
</p>

<p align="center">
  <img src="docs/screenshots/comix-menu.png" alt="The Comix menu: tiles for Search, Workspaces, Focus, Read later, Screenshot, QR code, Bangla typing, Browser lock and developer tools" width="900">
  <br><sub>One row for tabs and the address bar · the Comix menu with everything in one place</sub>
</p>

## Why Comix?

| | |
|---|---|
| 🪶 **Light on memory** | Tabs you haven't used for a while go to sleep. They wake up when you click them, and free RAM while they rest. |
| 🛡️ **Private by default** | Built-in ad blocker, strict tracking protection, no telemetry, no sponsored content, and cookie pop-ups closed for you. |
| 🎨 **Calm to look at** | Soft, flat colours, 12 built-in themes (6 dark, 6 light) and an automatic day/night switch. |
| 🇧🇩 **Speaks Bangla** | The whole browser can be in Bangla. Phonetic Bangla typing works in any box: type `ami` and get `আমি`. |
| 🧑‍💻 **Two modes** | Choose **General** for a simple browser or **Developer** to get the dev tools. You pick on the Welcome screen. |

<div align="center">
<img src="branding/logo/comix-mascot.svg" width="120" alt="Comi, the Comix comet">
<br><sub>Meet <b>Comi</b>, our comet. When you're offline, play <b>Comi Run</b>.</sub>
</div>

## Features

### For everyone
- **Command Bar (Ctrl+K)**: search tabs, history, commands, themes and settings in one box.
- **Workspaces & Focus Mode**: keep tabs in groups and hide distractions.
- **Read Later (Alt+Shift+R)** and **Site Notes (Alt+Shift+N)**.
- **Comix Downloads**: pause, resume, retry, and add a download from a link.
- **Screenshot & draw**: add arrows, boxes and text, highlight, and blur private parts before you share.
- **QR code**: open the current page on your phone in one scan.
- **Browser lock**: lock Comix with a PIN when you step away.
- **Battery Saver, data meter with a monthly limit, mouse gestures, clipboard history, your own shortcuts.**
- **Profiles**: keep work and home separate.

### For developers
- Page report: detected technologies, SEO preview and accessibility checks (including contrast).
- **Dev Tools page**: JSON formatter, regex tester, fake data generator (BD/EN; JSON/CSV/SQL), localhost scanner, text diff, cookie viewer, per-site CSS.
- **JS playground**, API tester, device preview and Markdown preview.
- Request rules (block / redirect / add header), JS error badge, copy element, developer profile and more in Ctrl+K.

## What's new in 1.6
General/Developer mode · calm flat colours · Comi Run offline game · Help & What's new page · Bangla typing · browser lock · screenshot & draw · QR code · data meter · request rules · EasyList filters · many developer tools.

The full list is inside Comix: **Help → What's new** (`about:comix-help`).

## Install
1. Download `Comix-x.y.z-Setup.exe` from **[Releases](https://github.com/itrabbi24/comix/releases/latest)**.
2. Run it and follow the steps. A portable `.zip` is also available.
3. On first start, choose **General** or **Developer** mode.

Comix checks for updates itself and shows a bar when a new version is out.

## Build from source
Comix is built on the Gecko engine. Windows, ~40 GB free disk space and [MozillaBuild](https://wiki.mozilla.org/MozillaBuild) are needed.

```powershell
powershell scripts/fetch-engine.ps1   # first time: downloads the engine source
powershell scripts/apply.ps1          # copies Comix files and patches onto the engine
powershell scripts/build.ps1          # full build (a few hours the first time; -Faster for UI-only changes)
powershell scripts/package.ps1        # makes the installer and zip in dist/
```

### Project layout
| Path | What's inside |
|---|---|
| `src/browser/comix/` | Comix pages (Settings, New Tab, Downloads, Help, Dev Tools, game…) and browser features |
| `src/themes/` | The 12 built-in themes |
| `src/branding/comix/` | Branding and default preferences |
| `branding/` | Logo, mascot and generated icons |
| `scripts/` | Fetch, apply, build and package scripts |
| `ROADMAP.md` | Planned and finished features |

## License
Comix code is available under the [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/).
The Comix name, logo and Comi mascot are by rotexit.

<div align="center"><sub>Made with care by <a href="https://rotexit.com/">rotexit</a></sub></div>
