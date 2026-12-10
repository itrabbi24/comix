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
- ✅ 10 Bangla UI (v1.5.1): Comix Bangla language pack (tools/make-langpack.py, no Firefox/Mozilla text) + Bangla for Comix's own pages (comix-i18n.js); switch in about:comix → Language.
- ⏳ 12 Updates (check is built; needs `rotexit.com/comix/update.json` and a signed installer).
- 🧪 v1.6, written, waiting for the build + test: 19, 20, 22, 23, 26, 27, 28, 31 (colour picker), 32, 33, 34, 36, 38, 41, 43, 44, 46, 47, 48, 50, 53, 54, 55, 56, 57, 58, 59, 60 (block/redirect/header; no mocking yet), 62, 63 (data generator; no form filler yet), 65–70, 73, 80; also 25 Battery Saver, 29 Bangla fonts (Nirmala UI), 30 site permissions, 37 cookie viewer (view/copy/delete, about:comix-tools#cookies), 61 site CSS (user styles; no user scripts, for safety), 71 Bangla phonetic typing (Ctrl+Alt+B), 75 (engine Link Preview: long-press a link for key points made on the computer), 78 bookmark check, 21 clipboard history (session only), 49 mouse gestures, 74 browser lock (PIN), 35 Developer profile (Ctrl+K), 51 EasyList + EasyPrivacy domain rules (switch in about:comix).
- 🆕 v1.6 extras (user requests): General / Developer mode (Welcome + about:comix), calm flat colours (no gradients, flat Comi mascot), Comi Run offline game (about:comix-game + card on the no-internet page), illustrations for empty/offline states, Comix Help & What's new (about:comix-help, replaces Mozilla help links), Dev Tools page (about:comix-tools) and JS playground (about:comix-play).
- ✅ Also done in v1.6: 24 (Screenshot & draw in about:comix-tools), 40 (QR code, localhost → LAN IP), 52 (custom shortcuts in about:comix).
- ⏭️ Still to do: 39, 42, 45, 64, 72, 76, 77, 79.

## v1.6+ — Next features (planned 2026-11-30)
Priority order: 41 → 19 → 27 → 32 → 28 → 20 → 25 → 21, then the rest.

41. **Chrome-style profiles** — avatar button in the toolbar (name/initial + colour) listing all profiles, one click opens one in its own window; profile picker at startup (optional); per-profile name, colour, avatar and Comix theme; "Add profile" and Guest mode. Built on Gecko SelectableProfileService (`browser.profiles.enabled` is already on). Note: each open profile is its own process set (~300–400 MB), unlike Chrome — Light Profiles (27) are the low-RAM option.

### Everyday
19. **Cookie banner auto-reject** — "Accept cookies" popups are declined automatically (Gecko cookie-banner service, reject mode).
20. **Split View** — two tabs side by side in one window (read + take notes).
21. **Clipboard History** — last 20 copied items, paste again from Ctrl+K.
22. **Tab Search & Tab Groups button** — find tabs fast when many are open.
23. **Auto Picture-in-Picture** — a playing video pops out when you switch tabs.
24. **Quick Screenshot & Annotate** — capture a page and draw/write on it.

### Light on RAM & data
25. **Battery Saver** — on laptop battery: fewer animations, background tabs sleep sooner.
26. **Per-site RAM / data meter** — which site uses the most memory and data.
27. **Light Profiles (Containers)** — Work / Personal / Shopping identities in the *same* window, each with its own cookies and logins. Much less RAM than a full second profile (no second browser process set). Full profiles stay available for completely separate setups.

### Bangla
28. **Bangla ⇄ English page translation** — runs on the computer, nothing sent to the cloud (Gecko local translation engine).
29. **Better Bangla fonts** — a clear Bangla font set as default for Bangla text on every site.

### Privacy
30. **Per-site permissions panel** — camera, mic, location, notifications for all sites in one place.

### Developers (extra)
31. **Color picker & ruler** — pick a colour from any page (hex/rgb/hsl copied) and measure elements.
32. **API tester (about:comix-api)** — send GET/POST/PUT/DELETE with headers and JSON body, see status, time, headers and pretty JSON; history of requests.
33. **Localhost dashboard** — finds running dev servers (3000, 5173, 8000, 8080, 4200, 5000…) and lists them on the New Tab; one click to open.
34. **Auto-reload on file change** — watch a local folder and reload the tab when files change (for plain HTML/CSS work without a dev server).
35. **Dev Profile** — one click creates a clean "Developer" profile: DevTools dark, cache off, Browser Toolbox on, no extensions — keeps your normal profile untouched.
36. **Network throttling presets in Ctrl+K** — "Slow 3G", "Fast 4G", "Offline" for testing on poor connections.
37. **Cookie & storage editor** — view/edit/delete cookies, localStorage and IndexedDB for the current site in one panel.
38. **Regex & JSON tools page** — test a regex live, JSON → TypeScript types, JSON diff.
39. **Responsive screenshots** — one click captures the page at phone, tablet and desktop sizes.
40. **QR code for this page** — open the current (or localhost-over-LAN) URL on your phone for mobile testing.

### More ideas (added 2026-11-30)
42. **Sidebar web panels** — WhatsApp Web, Messenger, an AI chat or any site pinned in the sidebar, always one click away.
43. **Comix Backup** — export bookmarks, passwords, settings, themes and Read Later to one file; restore on a new PC (there is no Mozilla Sync in Comix).
44. **Monthly data limit** — for mobile data/hotspot: set e.g. 20 GB, see usage, warning at 80% and 100%.
45. **Kids Mode** — a locked profile with a site allow-list, safe search and a daily time limit.
46. **Sessions** — save all open tabs as a named session ("Office", "Project X") and reopen it later.
47. **Read aloud** — Reader View reads the page aloud (Bangla and English, using Windows voices).
48. **Video speed control** — 0.5×–3× speed for any video on any site, with keyboard shortcuts.
49. **Mouse gestures** — draw with the right button: back, forward, close tab, reopen tab, reload.
50. **Secure DNS choice** — DNS over HTTPS with a simple choice (Cloudflare, Quad9, AdGuard ad-blocking DNS, off).
51. **Stronger ad blocker** — subscribe to standard filter lists (EasyList, EasyPrivacy) on top of Comix's own list, updated weekly.
52. **Custom shortcuts** — change any Comix keyboard shortcut.
53. **Auto dark by time** — dark theme after sunset, light in the morning.
54. **Proxy switcher (developers)** — quick switch between no proxy, a local debugging proxy (e.g. :8080) and a SOCKS proxy.

### Developers — more (added 2026-11-30)
55. **Web Vitals HUD** — a small live overlay: LCP, CLS, INP, FPS, JS heap and request count for the current page.
56. **JS error badge** — the toolbar shows how many JavaScript errors the current page has; click to open the console at the first one.
57. **Tech stack detector** — shows what the site is built with (React, Vue, Next.js, Laravel, WordPress, Tailwind, CDN, analytics…).
58. **SEO & social preview** — title/description length, headings outline, Open Graph and X/Twitter card preview, robots and canonical checks.
59. **Accessibility checker** — overlay for low colour contrast, missing alt text, missing labels, heading order, with a list of fixes.
60. **Request rules (Requestly-style)** — block, redirect, mock a response or add/modify headers (e.g. Authorization) per URL pattern; on/off per rule.
61. **User styles & user scripts** — your own CSS or JS for any site (like Stylus / Tampermonkey), built in, with an editor.
62. **JS playground** — a scratch page with editor + live console to try JavaScript, TypeScript or a quick HTML/CSS snippet; snippets are saved.
63. **Fake data & form filler** — fill any form with test data (names, emails, phone numbers, addresses, Bangla and English lorem ipsum) in one click.
64. **Folder → localhost** — drag a folder onto Comix to serve it on a local port (static site preview, no Node/Python needed).
65. **Markdown preview** — open local .md files rendered GitHub-style, with live reload.
66. **Copy element as image / code** — right-click any element: copy as PNG, copy its HTML, or copy its computed CSS.
67. **Dev converters** — hash (MD5/SHA-1/SHA-256), number bases, colour formats (hex/rgb/hsl/oklch), Unix ↔ date with time zones, cron explainer.
68. **Quick docs search in Ctrl+K** — "mdn flex", "npm react", "gh repo", "so error text", "caniuse dialog" jump straight to the docs.
69. **HAR export in one click** — save the page's network log for a bug report.
70. **Device frames** — responsive view inside real phone/tablet frames for screenshots and demos.

### More ideas 2 (added 2026-11-30)
71. **Bangla phonetic typing (Avro-style)** — type "ami tomake" and get "আমি তোমাকে" in any text box; toggle with a shortcut.
72. **Bangla spell check** — a Bangla dictionary for the built-in spell checker.
73. **Install website as app** — put any site (WhatsApp, Gmail, YouTube) on the Windows taskbar as its own app window.
74. **Browser lock (PIN/password)** — lock Comix on a shared PC; unlock to continue where you left off.
75. **Page summary on the computer** — a short summary of a long article, made locally (no cloud).
76. **Download scheduler & speed limit** — start big downloads at night, or limit the speed so browsing stays fast.
77. **Save page as one file** — the whole page with images in a single file for offline reading.
78. **Dead bookmark check** — finds bookmarks whose sites no longer work and offers to remove them.
79. **Tab recorder** — record a tab (video + sound) for bug reports and tutorials.
80. **Auto tab groups by site** — tabs from the same site are stacked together automatically.

## Ideas parked for later
- Per-site data usage meter, clipboard history, sync between PCs through a Rotexit account.

## v1.7.4 to-do (2026-12-10, user: "sob gula one by one")
- [ ] 1. Build + test today's changes in a real window
- [~] 2. Browser chrome cleanup (tab bar, address bar, menu) — first pass done
- [x] 3. Light-mode check of Comix pages
- [ ] 4. v1.7.4 release (VERSION, notes, GitHub, update.json)
- [x] 5. Auto-lock after idle minutes
- [x] 6. Wrong-PIN limit (wait after several tries)
- [x] 7. Forgot PIN: safe reset (removes only the lock)
- [x] 8. Lock screen design (Comi + clock)
- [x] 9. about:comix side navigation
- [x] 10. about:comix settings search
- [x] 11. Welcome: Import from Chrome/Edge
- [x] 12. New tab: optional todo / daily background
- [x] 13. Bangla gaps
- [ ] 14. README screenshots refresh
- [x] 15. Restore-session after a crash — already built in (browser.sessionstore.resume_from_crash default on; about:sessionrestore after repeated crashes)
