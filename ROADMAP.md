# Comix Feature Roadmap

Comix = Firefox engine + Comix's own features. Developed by Rotexit (rotexit.com).
Rule: every feature can be turned on or off in `about:comix`, and must not raise RAM use.

## Done in v1.0 (built, not tested yet)
- Tab Sleep (idle tabs free their RAM) + faded look for sleeping tabs
- about:comix: live RAM meter, "Sleep all tabs now", quick switches
- Animated welcome screen, Comix UI theme, low-RAM + privacy defaults

## v1.1 — "Light & Saver" (the main reason to choose Comix)
1. **RAM Guard** — user sets a limit (e.g. 1.5 GB). When Comix goes over it, the oldest unused tabs sleep automatically until it is back under. A small badge shows current RAM.
2. **Data Saver** — for mobile data and hotspots: no video autoplay, lighter images, blocks heavy trackers and ads. Shows "MB saved today / this month".
3. **Built-in ad blocker** — ships with a trusted open-source blocker turned on, with a per-site on/off switch in the address bar.
   - ✅ v1.1.0: Comix's own lightweight blocker (curated ad-network list + cosmetic hiding), on by default, allowed-sites list and counters in about:comix. Still to do: the address-bar on/off switch per site.

## v1.2 — "Productivity"
4. **Command Bar (Ctrl+K)** — one search box for open tabs, history, bookmarks, settings and actions ("sleep tabs", "clear cookies for this site", "dark mode").
5. **Workspaces** — named sets of tabs (Work, Study, Shopping). Switch with one click; tabs not in use sleep.
6. **Site Notes** — a small notes panel in the sidebar that remembers notes per website.
7. **Read Later** — save a page for reading offline, in Reader View.

## v1.3 — "Focus & Comfort"
8. **Focus Mode** — block chosen sites (Facebook, YouTube…) for a timer such as 25 or 50 minutes; good for students and work.
9. **Dark pages everywhere** — one switch to make any website dark.
10. **Bangla first** — Bangla UI language option, one-click page translation (Bangla ⇄ English) that runs on the computer, no cloud.

## v1.4 — "Trust"
11. **Privacy Report** — weekly card: trackers blocked, ads blocked, data saved.
12. **Comix Updates** — auto-update from rotexit.com (needs an update server and a code-signing certificate).

## v1.5 / v1.6 — "For developers" (done)
13. **Developer tools in Ctrl+K** — DevTools, console, responsive view, view source, hard reload, screenshot, JavaScript on/off, HTTP cache toggle, copy link as Markdown, about:debugging, clear one site's data.
14. **Clipboard toolbox** — format/minify JSON, Base64 encode/decode, URL encode/decode, decode JWT, Unix timestamp to date, new UUID.
15. **User-agent switcher** — pretend to be iPhone, Android or Chrome desktop; reset to Comix.
16. **Localhost launcher** — open localhost:3000 / 5173 / 8000 / 8080 / 4200 in one step.
17. **Copy page as cURL** — current page as a `curl` command.
18. **Developer settings** in about:comix — Browser Toolbox + remote debugging switch, cache off, dark DevTools.

## Status
- ✅ Done: 1–9, 11, 13–18 (Workspaces, Focus Mode, Dark pages, Privacy Report in v1.4–1.5).
- ⏳ 10 Bangla UI (needs language pack), 12 Updates (check is built; needs `rotexit.com/comix/update.json` and a signed installer).

## Ideas parked for later
- Per-site data usage meter, clipboard history, sync between PCs through a Rotexit account.
