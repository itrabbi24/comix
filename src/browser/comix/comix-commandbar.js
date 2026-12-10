/* Comix Command Bar (Ctrl+K), Read Later and Site Notes.
 * Loaded in every browser window (browser.xhtml). Developed by rotexit (rotexit.com)
 *
 *  - Ctrl+K: one box to jump to an open tab, a page from history/bookmarks, a Comix
 *    command (themes, sleep tabs, ad blocker, downloads...), a Read Later page, or search.
 *  - Read Later: "Save for later" in the bar (or Alt+Shift+R) keeps the page in
 *    comix.readlater (JSON). Items show in the bar until opened or removed.
 *  - Site Notes: "Note for this site" (or Alt+Shift+N) opens a small note card that is
 *    saved per website in comix.notes (JSON) and reappears when you return. */
"use strict";

var ComixCommandBar = {
  PREF_READLATER: "comix.readlater",
  PREF_NOTES: "comix.notes",
  _root: null,
  _input: null,
  _list: null,
  _items: [],
  _sel: 0,
  _seq: 0,

  init() {
    window.addEventListener("keydown", e => this._onKey(e), true);
    // Ctrl+K is Firefox's "focus search" key (key_search); point it at the Command Bar.
    const key = document.getElementById("key_search");
    if (key) {
      key.removeAttribute("command");
      key.addEventListener("command", () => (this.isOpen ? this.close() : this.open()));
    }
    dump(`[comix] command bar ready (key_search ${key ? "taken over" : "missing"})\n`);
    gBrowser.tabContainer.addEventListener("TabSelect", () => this._syncNote());
    gBrowser.addTabsProgressListener({
      onLocationChange: (browser, webProgress) => {
        if (webProgress.isTopLevel && browser === gBrowser.selectedBrowser) this._syncNote();
      },
    });
  },

  /* ---------- helpers ---------- */
  _h(tag, attrs = {}, text) {
    const el = document.createElementNS("http://www.w3.org/1999/xhtml", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text != null) el.textContent = text;
    return el;
  },
  _json(pref, fallback) {
    try { return JSON.parse(Services.prefs.getStringPref(pref, "")) ?? fallback; } catch { return fallback; }
  },
  _setJson(pref, value) { Services.prefs.setStringPref(pref, JSON.stringify(value)); },
  _open(url, where = "current") {
    openTrustedLinkIn(url, where);
  },
  _host(uri) {
    try { return uri.host.replace(/^www\./, ""); } catch { return ""; }
  },

  /* ---------- keyboard ---------- */
  // v1.6 custom shortcuts (roadmap 52): comix.keys = {"readLater": "Alt+Shift+R", …}; "" = no shortcut.
  DEFAULT_KEYS: { commandBar: "Ctrl+K", readLater: "Alt+Shift+R", note: "Alt+Shift+N", lock: "Ctrl+Alt+L", tools: "", annotate: "", focus: "", downloads: "" },
  keys() { return { ...this.DEFAULT_KEYS, ...this._json("comix.keys", {}) }; },
  comboOf(e) {
    if (["Control", "Alt", "Shift", "Meta", "OS"].includes(e.key)) return "";
    const k = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5)
      : /^F\d+$/.test(e.code) ? e.code : e.key.length === 1 ? e.key.toUpperCase() : e.key;
    return [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Meta", k].filter(Boolean).join("+");
  },
  _runKey(action) {
    const mod = n => ChromeUtils.importESModule(`chrome://browser/content/comix/${n}.sys.mjs`)[n];
    switch (action) {
      case "commandBar": return this.isOpen ? this.close() : this.open();
      case "readLater": return this.saveForLater();
      case "note": return this.showNote(true);
      // v1.7.7: no PIN yet -> open the lock setup instead of doing nothing
      case "lock": { const l = mod("ComixLock"); return l.enabled ? l.lockNow() : switchToTabHavingURI("about:comix#lock", true); }
      case "tools": return openTrustedLinkIn("about:comix-tools", "tab");
      case "annotate": return window.ComixDevUI?.screenshot?.();
      case "focus": { const f = mod("ComixFocus"); return f.active ? f.stop() : f.start(25); }
      case "downloads": return BrowserCommands.downloadsUI();
    }
  },

  _onKey(e) {
    // v1.6: custom shortcuts. Ctrl+K stays on Firefox's key_search element unless it was changed.
    const combo = this.comboOf(e);
    if (combo) {
      const keys = this.keys();
      const ks = document.getElementById("key_search");
      if (ks) ks.toggleAttribute("disabled", keys.commandBar !== "Ctrl+K");
      const action = Object.keys(keys).find(a => keys[a] && keys[a] === combo && !(a === "commandBar" && combo === "Ctrl+K" && ks));
      if (action) {
        e.preventDefault();
        e.stopPropagation();
        this._runKey(action);
        return;
      }
      if (Object.values(keys).length) return; // the old fixed keys below are replaced by comix.keys
    }
    const accel = AppConstants.platform === "macosx" ? e.metaKey : e.ctrlKey;
    if (accel && !e.shiftKey && !e.altKey && e.code === "KeyK" && !document.getElementById("key_search")) {
      e.preventDefault();
      e.stopPropagation();
      this.isOpen ? this.close() : this.open();
    } else if (e.altKey && e.shiftKey && e.code === "KeyR") {
      e.preventDefault();
      this.saveForLater();
    } else if (e.altKey && e.shiftKey && e.code === "KeyN") {
      e.preventDefault();
      this.showNote(true);
    }
  },

  /* ---------- command bar ---------- */
  get isOpen() { return !!this._root && !this._root.hidden; },

  _build() {
    const root = this._h("div", { id: "comix-cmdbar", hidden: "true" });
    const box = this._h("div", { class: "cmd-box", role: "dialog", "aria-label": "Comix Command Bar" });
    const input = this._h("input", { class: "cmd-input", type: "text", placeholder: "Type a command, a tab, a site or a search…", "aria-label": "Command" });
    const list = this._h("ul", { class: "cmd-list", role: "listbox" });
    const hint = this._h("div", { class: "cmd-hint" }, "↑↓ to choose · Enter to open · Shift+Enter in new tab · Esc to close");
    box.append(input, list, hint);
    root.append(box);
    root.addEventListener("mousedown", e => { if (e.target === root) this.close(); });
    input.addEventListener("input", () => this._update());
    input.addEventListener("keydown", e => {
      if (e.key === "ArrowDown") { e.preventDefault(); this._move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); this._move(-1); }
      else if (e.key === "Enter") { e.preventDefault(); this._run(this._items[this._sel], e.shiftKey); }
      else if (e.key === "Escape") { e.preventDefault(); this.close(); }
    });
    document.getElementById("browser").append(root);
    this._root = root; this._input = input; this._list = list;
  },

  _profiles() {
    return ChromeUtils.importESModule("resource:///modules/profiles/SelectableProfileService.sys.mjs").SelectableProfileService;
  },
  open() {
    // v1.7.5: never show the Comix menu and the Command Bar at the same time
    try { document.getElementById("comix-menu-panel")?.hidePopup(); } catch {}
    // refresh the profile list in the background for the next keystrokes
    this._profiles().getAllProfiles().then(list => {
      const cur = this._profiles().currentProfile;
      this._profileCache = list.filter(p => !cur || p.id !== cur.id);
    }).catch(() => {});
    dump("[comix] command bar open\n");
    if (!this._root) this._build();
    this._root.hidden = false;
    this._input.value = "";
    this._update();
    this._input.focus();
    // focus again after layout, otherwise the first keys can still go to the page
    requestAnimationFrame(() => this._input.focus());
  },
  close() {
    if (!this._root) return;
    this._root.hidden = true;
    gBrowser.selectedBrowser.focus();
  },
  _move(d) {
    if (!this._items.length) return;
    this._sel = (this._sel + d + this._items.length) % this._items.length;
    this._paint();
  },

  _commands() {
    const C = (label, run, kind = "Command") => ({ label, run, kind });
    const cmds = [
      C("New tab", () => BrowserCommands.openTab()),
      C("New private window", () => OpenBrowserWindow({ private: true })),
      C("Reopen closed tab", () => SessionStore.undoCloseTab(window, 0)),
      C("Save this page for later", () => this.saveForLater()),
      C("Note for this site", () => this.showNote(true)),
      C("Sleep all background tabs", () => {
        for (const t of gBrowser.tabs) if (!t.selected && !t.pinned && !t.soundPlaying && t.linkedPanel) gBrowser.discardBrowser(t);
      }),
      C("Downloads", () => switchToTabHavingURI("about:comix-downloads", true)),
      C("Comix Settings", () => switchToTabHavingURI("about:comix", true)),
      C("Settings", () => openPreferences()),
      C("Add-ons and themes", () => BrowserAddonUI.openAddonsMgr()),
      C("History", () => PlacesCommandHook.showPlacesOrganizer("History")),
      C("Bookmarks", () => PlacesCommandHook.showPlacesOrganizer("AllBookmarks")), // v1.7.6: opens about:comix-bookmarks (hook in comix-tabsleep.js)
      C("Clear recent history…", () => Sanitizer.showUI(window)),
      C(Services.prefs.getBoolPref("comix.adblock.enabled", true) ? "Turn ad blocker off" : "Turn ad blocker on",
        () => Services.prefs.setBoolPref("comix.adblock.enabled", !Services.prefs.getBoolPref("comix.adblock.enabled", true))),
      C("Compact mode on/off", () => {
        Services.prefs.setBoolPref("browser.compactmode.show", true);
        Services.prefs.setIntPref("browser.uidensity", Services.prefs.getIntPref("browser.uidensity", 0) === 1 ? 0 : 1);
      }),
      C("Vertical tabs on/off", () => Services.prefs.setBoolPref("sidebar.verticalTabs", !Services.prefs.getBoolPref("sidebar.verticalTabs", false))),
      C("Full screen", () => { window.fullScreen = !window.fullScreen; }),
      C("Print", () => PrintUtils.startPrintWindow(gBrowser.selectedBrowser.browsingContext)),
    ];
    // Focus, dark pages, updates
    const mod = n => ChromeUtils.importESModule(`chrome://browser/content/comix/${n}.sys.mjs`)[n];
    const focus = mod("ComixFocus");
    if (focus.active) cmds.push(C(`End Focus Mode (${focus.minutesLeft} min left)`, () => focus.stop(), "Focus"));
    else for (const m of [25, 50, 90]) cmds.push(C(`Focus for ${m} minutes`, () => { focus.start(m); this._toast(`Focus Mode on for ${m} minutes`); }, "Focus"));
    cmds.push(C("Focus Mode settings", () => switchToTabHavingURI("about:comix-focus", true), "Focus"));
    // v1.6: Bangla phonetic typing (roadmap 71)
    const bnType = Services.prefs.getBoolPref("comix.bangla.typing", false);
    cmds.push(C(bnType ? "Bangla typing off (বাংলা টাইপিং বন্ধ)" : "Bangla typing on — type ami, get আমি (Ctrl+Alt+B)",
      () => { Services.prefs.setBoolPref("comix.bangla.typing", !bnType); this._toast(bnType ? "Bangla typing off" : "Bangla typing on — Ctrl+Alt+B to switch"); }, "Bangla"));
    // v1.6: QR code for this page (roadmap 40) — the engine's QR dialog (with the Comix logo).
    // For localhost pages the computer's network address is used, so a phone on the same Wi-Fi can open it.
    if (/^https?:/.test(gBrowser.selectedBrowser.currentURI?.spec || "")) {
      // v1.7: moved into showQR() so the right-click menu and the Comix menu can use it too
      cmds.push(C("QR code for this page (open it on your phone)", () => this.showQR(), "Share"));
    }
    // v1.6: Screenshot & draw (roadmap 24) — for everyone, not only developers
    if (window.ComixDevUI) cmds.push(C("Screenshot and draw on it (arrows, boxes, text, blur)", () => ComixDevUI.screenshot(), "Share"));
    // v1.6: Browser lock (roadmap 74)
    const lockMod = mod("ComixLock");
    cmds.push(lockMod.enabled ? C("Lock Comix now", () => lockMod.lockNow(), "Privacy")
      : C("Set up a browser lock (PIN)", () => switchToTabHavingURI("about:comix#lock", true), "Privacy"));
    // v1.6: Clipboard history (roadmap 21), from ComixType (this session only)
    const typeMod = mod("ComixType");
    for (const h of typeMod.history) {
      const one = h.text.replace(/\s+/g, " ");
      cmds.push(C(`Copy again: ${one.length > 70 ? one.slice(0, 70) + "…" : one}`, () => {
        Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(h.text);
        this._toast("Copied — paste with Ctrl+V");
      }, "Clipboard"));
    }
    if (typeMod.history.length) cmds.push(C("Clear clipboard history", () => typeMod.clearHistory(), "Clipboard"));
    // v1.6: Help, What's new and the offline game
    cmds.push(C("Comix Help (shortcuts and tips)", () => switchToTabHavingURI("about:comix-help", true), "Help"));
    cmds.push(C("What's new in Comix", () => switchToTabHavingURI("about:comix-help#new", true), "Help"));
    cmds.push(C("Play Comi Run (game)", () => openTrustedLinkIn("about:comix-game", "tab"), "Fun"));
    const dark = mod("ComixDark");
    cmds.push(C(dark.enabled ? "Dark pages off" : "Dark pages on", () => Services.prefs.setBoolPref("comix.dark.enabled", !dark.enabled), "Look"));
    const host = this._currentHost();
    if (host && dark.enabled) cmds.push(C(dark.isException(host) ? `Dark pages on for ${host}` : `Dark pages off for ${host}`, () => dark.toggleSite(host), "Look"));
    // v1.7: opens the Comix update page (checks, downloads with progress, installs)
    // cmds.push(C("Check for Comix updates", async () => {
    //   const r = await mod("ComixUpdate").check();
    //   this._toast(r.available ? `Comix ${r.version} is available` : r.error ? "Couldn't check for updates right now" : "Comix is up to date");
    // }));
    cmds.push(C("Check for Comix updates", () => switchToTabHavingURI("chrome://browser/content/comix/update.html", true), "Help"));
    // Workspaces
    if (window.ComixWorkspaces) {
      for (const n of ComixWorkspaces.names) if (n !== ComixWorkspaces.current) cmds.push(C(`Workspace: ${n}`, () => ComixWorkspaces.show(n), "Workspace"));
      cmds.push(C("New workspace…", () => ComixWorkspaces.create(), "Workspace"));
    }
    // Developer
    const D = (label, run) => C(label, run, "Developer");
    const key = id => () => document.getElementById(id)?.doCommand();
    cmds.push(
      D("Developer tools", key("key_toggleToolbox")),
      D("Browser console", key("key_browserConsole")),
      D("Responsive design mode (phone/tablet view)", key("key_responsiveDesignMode")),
      D("View page source", () => BrowserCommands.viewSource?.(gBrowser.selectedBrowser) ?? key("key_viewSource")()),
      D("Hard reload (skip cache)", () => BrowserCommands.reloadSkipCache()),
      D("Take a screenshot", () => Services.obs.notifyObservers(window, "menuitem-screenshot", "command_bar")),
      D(Services.prefs.getBoolPref("javascript.enabled", true) ? "JavaScript off" : "JavaScript on",
        () => { Services.prefs.setBoolPref("javascript.enabled", !Services.prefs.getBoolPref("javascript.enabled", true)); BrowserCommands.reload(); }),
      D(Services.prefs.getBoolPref("devtools.cache.disabled", false) ? "Turn HTTP cache back on" : "Disable HTTP cache (while DevTools is open)",
        () => Services.prefs.setBoolPref("devtools.cache.disabled", !Services.prefs.getBoolPref("devtools.cache.disabled", false))),
      D("Copy page URL as Markdown link", () => {
        const md = `[${gBrowser.selectedTab.label}](${gBrowser.selectedBrowser.currentURI.spec})`;
        Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(md);
        this._toast("Copied Markdown link");
      }),
      D("Debug add-ons and workers (about:debugging)", () => switchToTabHavingURI("about:debugging", true)),
    );

    // Developer 1.6: clipboard toolbox — reads the clipboard, transforms it, copies the result back
    const copy = s => Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(s);
    const clipTool = (label, fn) => D(`Clipboard: ${label}`, () => {
      const input = (typeof readFromClipboard == "function" ? readFromClipboard() : "") || "";
      if (!input.trim() && !/UUID/.test(label)) return this._toast("Clipboard is empty");
      try { copy(fn(input.trim())); this._toast(`${label} — copied`); }
      catch (e) { this._toast(`${label} failed: ${e.message}`); }
    });
    const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
    cmds.push(
      clipTool("Format JSON", s => JSON.stringify(JSON.parse(s), null, 2)),
      clipTool("Minify JSON", s => JSON.stringify(JSON.parse(s))),
      clipTool("Base64 encode", s => btoa(String.fromCharCode(...new TextEncoder().encode(s)))),
      clipTool("Base64 decode", b64dec),
      clipTool("URL encode", encodeURIComponent),
      clipTool("URL decode", decodeURIComponent),
      clipTool("Decode JWT", s => {
        const [h, p] = s.split(".");
        return JSON.stringify({ header: JSON.parse(b64dec(h)), payload: JSON.parse(b64dec(p)) }, null, 2);
      }),
      clipTool("Unix timestamp to date", s => { const n = Number(s); return new Date(n < 1e12 ? n * 1000 : n).toISOString(); }),
      clipTool("New UUID", () => crypto.randomUUID()),
      // v1.6 (roadmap 67): converters
      ...["MD5", "SHA1", "SHA256", "SHA512"].map(alg => clipTool(`${alg} hash`, s => {
        const h = Cc["@mozilla.org/security/hash;1"].createInstance(Ci.nsICryptoHash);
        h.init(Ci.nsICryptoHash[alg]);
        const bytes = new TextEncoder().encode(s);
        h.update(bytes, bytes.length);
        return [...h.finish(false)].map(c => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
      })),
      clipTool("Number to hex / binary / octal / decimal", s => {
        const t = s.replace(/[_\s]/g, "").toLowerCase();
        const n = BigInt(t); // BigInt understands 0x…, 0b… and 0o… prefixes itself
        return `dec ${n.toString(10)}\nhex 0x${n.toString(16)}\nbin 0b${n.toString(2)}\noct 0o${n.toString(8)}`;
      }),
      clipTool("Colour to hex / rgb / hsl", s => {
        const c = document.createElement("canvas").getContext("2d");
        c.fillStyle = "#010203"; c.fillStyle = s;
        if (c.fillStyle === "#010203" && !/010203/.test(s)) throw new Error("not a colour");
        c.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data;
        const hex = "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("") + (a < 255 ? a.toString(16).padStart(2, "0") : "");
        const R = r / 255, G = g / 255, B = b / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
        const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
        const hue = !d ? 0 : mx === R ? 60 * (((G - B) / d) % 6) : mx === G ? 60 * ((B - R) / d + 2) : 60 * ((R - G) / d + 4);
        const al = a < 255 ? ` / ${(a / 255).toFixed(2)}` : "";
        return `${hex}\nrgb(${r} ${g} ${b}${al})\nhsl(${Math.round((hue + 360) % 360)} ${Math.round(sat * 100)}% ${Math.round(l * 100)}%${al})`;
      }),
      clipTool("Date to Unix timestamp", s => {
        const t = Date.parse(s);
        if (isNaN(t)) throw new Error("not a date");
        return `${Math.floor(t / 1000)}\n${t} (ms)`;
      }),
      clipTool("Unix timestamp in time zones", s => {
        const n = Number(s), d = new Date(n < 1e12 ? n * 1000 : n);
        return ["UTC", "Asia/Dhaka", "Asia/Kolkata", "Europe/London", "America/New_York", "America/Los_Angeles", "Asia/Tokyo"]
          .map(z => `${z.padEnd(20)} ${d.toLocaleString("en-GB", { timeZone: z })}`).join("\n");
      }),
      clipTool("Explain cron expression", s => {
        const f = s.split(/\s+/);
        if (f.length < 5) throw new Error("needs 5 fields");
        const [mi, h, dom, mo, dow] = f;
        const part = (v, unit, names) => v === "*" ? `every ${unit}` : v.startsWith("*/") ? `every ${v.slice(2)} ${unit}s`
          : `${unit} ${v.split(",").map(x => names?.[x] ?? x).join(", ")}`;
        const days = { 0: "Sun", 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun" };
        const months = { 1: "Jan", 2: "Feb", 3: "Mar", 4: "Apr", 5: "May", 6: "Jun", 7: "Jul", 8: "Aug", 9: "Sep", 10: "Oct", 11: "Nov", 12: "Dec" };
        return `${s}\n→ ${[part(mi, "minute"), part(h, "hour"), part(dom, "day-of-month"), part(mo, "month", months), part(dow, "weekday", days)].join("; ")}`;
      }),
      D("Copy page as cURL command", () => {
        copy(`curl '${gBrowser.selectedBrowser.currentURI.spec.replace(/'/g, "'\\''")}' -H 'User-Agent: ${navigator.userAgent}'`);
        this._toast("Copied cURL command");
      }),
    );
    // v1.6 developer tools (comix-devtools-ui.js): Web Vitals HUD, network log (HAR)
    if (window.ComixDevUI) {
      cmds.push(
        D(ComixDevUI.hudIsOn() ? "Web Vitals HUD off" : "Web Vitals HUD on (LCP, CLS, INP, FPS)", () => ComixDevUI.toggleHud()),
        ComixDevUI.harIsOn()
          ? D("Save network log (HAR)", () => ComixDevUI.harSave())
          : D("Record network (HAR) — reloads this tab", () => ComixDevUI.harStart(true)),
        D("Open the console (JavaScript errors)", () => ComixDevUI.openConsole()),
        D("Device preview (phone, tablet, laptop frames)", () => {
          const u = gBrowser.selectedBrowser.currentURI;
          openTrustedLinkIn("about:comix-devices" + (/^(https?|file)$/.test(u?.scheme) ? "?url=" + encodeURIComponent(u.spec) : ""), "tab");
        }),
        D("Markdown preview (open a .md file)", () => openTrustedLinkIn("about:comix-md", "tab")),
        D("API Studio (send requests, collections)", () => openTrustedLinkIn("about:comix-api", "tab")),
        D("Network inspector (see this tab's requests, status codes)", () => openTrustedLinkIn("about:comix-network?bc=" + gBrowser.selectedBrowser.browsingContext.id, "tab")),
        D("Page report: tech stack, SEO and accessibility", () => ComixDevUI.inspect()),
        D("Dev tools page (JSON, regex, JS playground, fake data, diff)", () => openTrustedLinkIn("about:comix-tools", "tab")),
        D("Localhost dashboard (running dev servers)", () => openTrustedLinkIn("about:comix-tools#localhost", "tab")),
        D("Developer profile (separate profile with dev settings)", () => ComixDevUI.createDevProfile()),
        ...(this._currentHost() ? [
          D(`Custom CSS for ${this._currentHost()}`, () => openTrustedLinkIn(`about:comix-tools?host=${encodeURIComponent(this._currentHost())}#styles`, "tab")),
          D(`Cookies of ${this._currentHost()} (view, delete)`, () => openTrustedLinkIn(`about:comix-tools?host=${encodeURIComponent(this._currentHost())}#cookies`, "tab")),
        ] : []),
      );
    }
    // Video speed (roadmap 48)
    for (const r of [0.5, 1, 1.25, 1.5, 1.75, 2, 3]) {
      cmds.push(C(`Video speed ${r}×`, async () => {
        const actor = gBrowser.selectedBrowser.browsingContext?.currentWindowGlobal?.getActor?.("ComixDev");
        const n = actor ? await actor.sendQuery("ComixDev:speed", { rate: r }).catch(() => 0) : 0;
        this._toast(n ? `Video speed ${r}×` : `Speed set to ${r}× — it applies when a video plays on this page`);
      }, "Video"));
    }
    // Sessions (roadmap 46): save all tabs of this window under a name, reopen later
    const sessions = this._json("comix.sessions", {});
    cmds.push(C("Save these tabs as a session…", () => {
      const out = { value: "" };
      if (!Services.prompt.prompt(window, "Comix Sessions", "Name for this session (for example Office or Project X):", out, null, {})) return;
      const name = (out.value || "").trim().slice(0, 40);
      if (!name) return;
      const urls = gBrowser.visibleTabs.map(t => t.linkedBrowser.currentURI.spec).filter(u => /^(https?|file|about:comix)/.test(u));
      const all = this._json("comix.sessions", {});
      all[name] = { urls, saved: Date.now() };
      this._setJson("comix.sessions", all);
      this._toast(`Saved ${urls.length} tabs as “${name}”`);
    }, "Session"));
    for (const [name, sess] of Object.entries(sessions)) {
      cmds.push(C(`Open session: ${name} (${sess.urls.length} tabs)`, () => {
        const win = OpenBrowserWindow();
        win.addEventListener("load", () => {
          const sp = Services.scriptSecurityManager.getSystemPrincipal();
          sess.urls.forEach((u, i) => {
            if (i === 0) win.gBrowser.fixupAndLoadURIString(u, { triggeringPrincipal: sp });
            else win.gBrowser.addTab(u, { triggeringPrincipal: sp });
          });
        }, { once: true });
      }, "Session"));
      cmds.push(C(`Delete session: ${name}`, () => {
        const all = this._json("comix.sessions", {});
        delete all[name];
        this._setJson("comix.sessions", all);
        this._toast(`Session “${name}” deleted`);
      }, "Session"));
    }
    // Auto dark by time (roadmap 53)
    cmds.push(C(Services.prefs.getBoolPref("comix.theme.auto", false) ? "Auto day/night theme off" : "Auto day/night theme on (light by day, dark at night)",
      () => Services.prefs.setBoolPref("comix.theme.auto", !Services.prefs.getBoolPref("comix.theme.auto", false)), "Look"));

    // ---- v1.6 roadmap batch: engine features made easy to reach ----
    const sel = gBrowser.selectedTab;
    const others = gBrowser.visibleTabs.filter(t => t !== sel && !t.pinned && !t.splitview);
    // 20 Split View: this tab + the next one side by side
    if (gBrowser.addTabSplitView && !sel.splitview) {
      cmds.push(C("Split view: this tab with the next tab", () => {
        const i = gBrowser.visibleTabs.indexOf(sel);
        const next = gBrowser.visibleTabs[i + 1] && !gBrowser.visibleTabs[i + 1].pinned ? gBrowser.visibleTabs[i + 1]
          : gBrowser.addTrustedTab(AboutNewTab.newTabURL || "about:newtab");
        gBrowser.addTabSplitView([sel, next], { trigger: "menu_add" });
      }, "Tabs"));
      cmds.push(C("Split view: this tab with a new tab", () => {
        const t = gBrowser.addTrustedTab(AboutNewTab.newTabURL || "about:newtab");
        gBrowser.addTabSplitView([sel, t], { trigger: "menu_add" });
      }, "Tabs"));
    }
    if (sel.splitview?.unsplitTabs) cmds.push(C("Close split view", () => sel.splitview.unsplitTabs("comix_command"), "Tabs"));
    // 22 / 80 Tab groups
    if (gBrowser.addTabGroup) {
      cmds.push(C("Group tabs by site", () => {
        const bySite = new Map();
        for (const t of gBrowser.visibleTabs) {
          if (t.pinned || t.group || t.splitview) continue;
          let host = "";
          try { host = t.linkedBrowser.currentURI.host.replace(/^www\./, ""); } catch {}
          if (!host) continue;
          (bySite.get(host) || bySite.set(host, []).get(host)).push(t);
        }
        let n = 0;
        const colors = ["blue", "purple", "cyan", "orange", "pink", "green", "yellow", "red"];
        for (const [host, tabs] of bySite) {
          if (tabs.length < 2) continue;
          gBrowser.addTabGroup(tabs, { label: host, color: colors[n++ % colors.length] });
        }
        this._toast(n ? `Made ${n} group${n > 1 ? "s" : ""} of tabs by site` : "No site has two or more tabs open");
      }, "Tabs"));
      if (others.length) cmds.push(C("Put this tab in a new group", () => gBrowser.addTabGroup([sel], { label: "" }), "Tabs"));
    }
    cmds.push(C("List all tabs", () => gTabsPanel?.showAllTabsPanel?.(), "Tabs"));
    // 73 Install site as app (Windows taskbar)
    if (/^https?$/.test(sel.linkedBrowser.currentURI.scheme) && AppConstants.platform == "win") {
      cmds.push(C("Install this site as an app (taskbar window)", async () => {
        try {
          const { TaskbarTabs } = ChromeUtils.importESModule("moz-src:///browser/components/taskbartabs/TaskbarTabs.sys.mjs") /* v1.7: moved in Fx161 */;
          await TaskbarTabs.moveTabIntoTaskbarTab(sel);
        } catch (e) { console.error("Comix site app:", e); this._toast("Couldn't make an app from this site"); }
      }, "Apps"));
    }
    // 28 Translate the page (on this computer)
    cmds.push(C("Translate this page", async () => {
      try { await FullPageTranslationsPanel.open(new CustomEvent("comix")); }
      catch (e) { console.error(e); this._toast("Translation isn't available for this page"); }
    }, "Page"));
    // 47 Read aloud (Reader View + Narrate)
    cmds.push(C("Read this page aloud (Reader View)", () => {
      AboutReaderParent.toggleReaderMode(new CustomEvent("comix"));
      this._toast("In Reader View, press the headphones button to listen");
    }, "Page"));
    // 23 Auto Picture-in-Picture
    const pipPref = "media.videocontrols.picture-in-picture.enable-when-switching-tabs.enabled";
    cmds.push(C(Services.prefs.getBoolPref(pipPref, false) ? "Auto Picture-in-Picture off" : "Auto Picture-in-Picture on (video pops out when you switch tabs)",
      () => Services.prefs.setBoolPref(pipPref, !Services.prefs.getBoolPref(pipPref, false)), "Video"));
    // 31 Colour picker (eyedropper)
    cmds.push(D("Colour picker (eyedropper) — click any colour on the page", () => {
      const m = document.getElementById("menu_eyedropper");
      if (m) m.doCommand(); else this._toast("Open DevTools once, then try again");
    }));
    // 36 Offline mode (network throttling lives in DevTools → Network)
    cmds.push(D(Services.io.offline ? "Go back online" : "Go offline (test without internet)", () => BrowserOffline.toggleOfflineStatus()));
    cmds.push(D("Network throttling (Slow 3G, 4G…) — opens DevTools Network", key("key_netmonitor")));
    // 54 Proxy switcher
    const ptype = Services.prefs.getIntPref("network.proxy.type", 5);
    const PROX = [["No proxy", () => Services.prefs.setIntPref("network.proxy.type", 0)],
      ["System proxy", () => Services.prefs.setIntPref("network.proxy.type", 5)],
      ["Debug proxy localhost:8080 (HTTP/HTTPS)", () => { for (const k of ["http", "ssl"]) { Services.prefs.setStringPref(`network.proxy.${k}`, "127.0.0.1"); Services.prefs.setIntPref(`network.proxy.${k}_port`, 8080); } Services.prefs.setIntPref("network.proxy.type", 1); }],
      ["SOCKS5 proxy localhost:1080", () => { Services.prefs.setStringPref("network.proxy.socks", "127.0.0.1"); Services.prefs.setIntPref("network.proxy.socks_port", 1080); Services.prefs.setIntPref("network.proxy.socks_version", 5); Services.prefs.setBoolPref("network.proxy.socks_remote_dns", true); for (const k of ["http", "ssl"]) Services.prefs.setStringPref(`network.proxy.${k}`, ""); Services.prefs.setIntPref("network.proxy.type", 1); }]];
    for (const [label, fn] of PROX) cmds.push(D(`Proxy: ${label}`, () => { fn(); this._toast(`Proxy: ${label}`); }));
    void ptype;
    // 34 Auto-reload a local file when it changes
    if (sel.linkedBrowser.currentURI.schemeIs("file") && window.ComixDevUI) {
      cmds.push(D(ComixDevUI.watchIsOn?.() ? "Stop auto-reload on file change" : "Auto-reload this file when it changes", () => ComixDevUI.toggleWatch()));
    }

    // Localhost launcher: common dev-server ports
    for (const port of [3000, 5173, 8000, 8080, 4200]) {
      cmds.push(D(`Open localhost:${port}`, () => openTrustedLinkIn(`http://localhost:${port}/`, "tab")));
    }
    // User-agent switcher (global, until reset)
    const UA = {
      "iPhone": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "Android phone": "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      "Chrome desktop": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    };
    const uaOn = Services.prefs.prefHasUserValue("general.useragent.override");
    for (const [name, ua] of Object.entries(UA)) {
      cmds.push(D(`Pretend to be ${name} (user agent)`, () => {
        Services.prefs.setStringPref("general.useragent.override", ua); BrowserCommands.reload(); this._toast(`User agent: ${name}`);
      }));
    }
    if (uaOn) cmds.push(D("Reset user agent to Comix", () => {
      Services.prefs.clearUserPref("general.useragent.override"); BrowserCommands.reload(); this._toast("User agent reset");
    }));
    if (host) {
      cmds.push(D(`Clear cookies, storage and cache for ${host}`, () => {
        Services.clearData.deleteDataFromSite(host, {}, true, Ci.nsIClearDataService.CLEAR_ALL_CACHES |
          Ci.nsIClearDataService.CLEAR_COOKIES_AND_SITE_DATA, () => { BrowserCommands.reloadSkipCache(); this._toast(`Cleared data for ${host}`); });
      }));
    }

    cmds.push(C("New profile", () => this._profiles().createNewProfile(), "Profile"));
    cmds.push(C("Manage profiles", () => switchToTabHavingURI("about:profilemanager", true), "Profile"));
    for (const p of this._profileCache || []) {
      cmds.push(C(`Open profile: ${p.name}`, () => this._profiles().launchInstance(p), "Profile"));
    }
    for (const [name, mode] of [["Clean Light", 0], ["Clean Dark", 1], ["Clean Auto (follows Windows)", -1]]) {
      cmds.push(C(`Theme: ${name}`, async () => {
        if (mode < 0) Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); else Services.prefs.setIntPref("ui.systemUsesDarkTheme", mode);
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        (await AddonManager.getAddonByID("default-theme@mozilla.org"))?.enable();
      }, "Theme"));
    }
    for (const [id, name] of [["aurora", "Aurora"], ["midnight", "Midnight"], ["ocean", "Ocean"], ["forest", "Forest"], ["graphite", "Graphite"], ["ember", "Ember"], ["daylight", "Daylight"], ["cloud", "Cloud"], ["mint", "Mint"], ["sky", "Sky"], ["rose", "Rose"], ["sunset", "Sunset"]]) {
      cmds.push(C(`Theme: ${name}`, async () => {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        Services.prefs.clearUserPref("ui.systemUsesDarkTheme");
        (await AddonManager.getAddonByID(`comix-${id}@rotexit.com`))?.enable();
      }, "Theme"));
    }
    // v1.6 General / Developer mode: General hides the developer commands (and the
    // docs prefixes below) so the list stays short; one command switches modes.
    const modeMod = mod("ComixMode");
    if (!modeMod.isDev) {
      const general = cmds.filter(c => c.kind !== "Developer");
      general.push(C("Switch to Developer mode (show dev tools)", () => { modeMod.set("developer"); this._toast("Developer mode on"); }, "Mode"));
      return general;
    }
    cmds.push(C("Switch to General mode (hide dev tools)", () => { modeMod.set("general"); this._toast("General mode on"); }, "Mode"));
    return cmds;
  },

  async _history(q) {
    if (q.length < 2) return [];
    try {
      const db = await PlacesUtils.promiseDBConnection();
      const like = "%" + q.replace(/[\\%_]/g, "\\$&") + "%";
      const rows = await db.executeCached(
        `SELECT url, title FROM moz_places
         WHERE hidden = 0 AND (url LIKE :q ESCAPE '\\' OR title LIKE :q ESCAPE '\\')
         ORDER BY frecency DESC LIMIT 7`, { q: like });
      return rows.map(r => ({ kind: "History", label: r.getResultByName("title") || r.getResultByName("url"),
        detail: r.getResultByName("url"), url: r.getResultByName("url") }));
    } catch (e) {
      console.error("Comix command bar history:", e);
      return [];
    }
  },

  async _update() {
    const seq = ++this._seq;
    const q = this._input.value.trim();
    const ql = q.toLowerCase();
    const has = s => !ql || (s || "").toLowerCase().includes(ql);
    const items = [];

    for (const w of Services.wm.getEnumerator("navigator:browser")) {
      for (const t of w.gBrowser.tabs) {
        const url = t.linkedBrowser.currentURI?.spec || "";
        if (t === gBrowser.selectedTab || !(has(t.label) || has(url))) continue;
        items.push({ kind: "Tab", label: t.label, detail: url, tab: t, win: w });
      }
    }
    for (const r of this._json(this.PREF_READLATER, [])) {
      if (has(r.title) || has(r.url)) items.push({ kind: "Read later", label: r.title || r.url, detail: r.url, url: r.url, readLater: true });
    }
    for (const c of this._commands()) if (has(c.label)) items.push(c);

    // v1.6 (roadmap 68): docs shortcuts — "mdn flex", "npm react", "gh vite", "so <error>",
    // "caniuse dialog"… The docs row goes first so Enter opens it.
    const DOCS = {
      mdn: ["MDN", "https://developer.mozilla.org/search?q="],
      npm: ["npm", "https://www.npmjs.com/search?q="],
      gh: ["GitHub", "https://github.com/search?type=repositories&q="],
      so: ["Stack Overflow", "https://stackoverflow.com/search?q="],
      caniuse: ["Can I use", "https://caniuse.com/?search="],
      py: ["Python docs", "https://docs.python.org/3/search.html?q="],
      php: ["PHP manual", "https://www.php.net/manual-lookup.php?pattern="],
      laravel: ["Laravel docs", "https://laravel.com/docs/search?q="],
      react: ["React docs", "https://react.dev/?search="],
      tw: ["Tailwind docs", "https://tailwindcss.com/docs?q="],
      dart: ["Dart/Flutter API", "https://api.flutter.dev/?search="],
      crates: ["crates.io", "https://crates.io/search?q="],
      pkg: ["Go packages", "https://pkg.go.dev/search?q="],
    };
    const dm = /^([a-z]+)\s+(.+)$/i.exec(q);
    const devMode = ChromeUtils.importESModule("chrome://browser/content/comix/ComixMode.sys.mjs").ComixMode.isDev;
    if (!devMode) { /* General mode: no docs prefixes */ }
    else if (dm && DOCS[dm[1].toLowerCase()]) {
      const [name, base] = DOCS[dm[1].toLowerCase()];
      items.unshift({ kind: "Docs", label: `${name}: ${dm[2]}`, detail: base + encodeURIComponent(dm[2]), url: base + encodeURIComponent(dm[2]) });
    } else if (!q || "docs".startsWith(ql)) {
      if (q) items.push({ kind: "Docs", label: "Docs search: type mdn, npm, gh, so, caniuse, py, php, laravel, react, tw, dart, crates or pkg, then your words", detail: "" , run: () => {} });
    }

    this._items = items.slice(0, q ? 12 : 9);
    if (q) {
      const looksUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(q) || (!/\s/.test(q) && /\.[a-z]{2,}/i.test(q));
      // Matching tabs/commands come first so Enter runs them; the web-search row
      // goes last unless the text looks like a URL or nothing else matched.
      const row = looksUrl
        ? { kind: "Go to", label: q, url: /^[a-z][a-z0-9+.-]*:/i.test(q) ? q : "https://" + q }
        : { kind: "Search", label: `Search for “${q}”`, search: q };
      if (looksUrl || !this._items.length) this._items.unshift(row); else this._items.push(row);
      /* old: search row was always first, so Enter searched the web even when a command matched
      this._items.unshift(looksUrl
        ? { kind: "Go to", label: q, url: /^[a-z][a-z0-9+.-]*:/i.test(q) ? q : "https://" + q }
        : { kind: "Search", label: `Search for “${q}”`, search: q });
      */
    }
    this._sel = 0;
    this._paint();

    const hist = await this._history(q);
    if (seq !== this._seq || !hist.length) return;
    const seen = new Set(this._items.map(i => i.url || i.detail));
    this._items.push(...hist.filter(h => !seen.has(h.url)));
    this._paint();
  },

  _paint() {
    const list = this._list;
    list.textContent = "";
    this._items.forEach((it, i) => {
      const li = this._h("li", { class: "cmd-item" + (i === this._sel ? " sel" : ""), role: "option" });
      li.append(this._h("span", { class: "cmd-kind" }, it.kind), this._h("span", { class: "cmd-label" }, it.label));
      if (it.detail) li.append(this._h("span", { class: "cmd-detail" }, it.detail));
      if (it.readLater) {
        const rm = this._h("button", { class: "cmd-rm", title: "Remove from Read Later" }, "×");
        rm.addEventListener("mousedown", e => { e.preventDefault(); e.stopPropagation(); this._removeReadLater(it.url); this._update(); });
        li.append(rm);
      }
      li.addEventListener("mousemove", () => { if (this._sel !== i) { this._sel = i; this._paint(); } });
      li.addEventListener("mousedown", e => { e.preventDefault(); this._run(it, e.shiftKey || e.button === 1); });
      list.append(li);
    });
    list.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
  },

  async _run(it, newTab) {
    if (!it) return;
    this.close();
    try {
      if (it.tab) { it.win.gBrowser.selectedTab = it.tab; it.win.focus(); }
      else if (it.run) await it.run();
      else if (it.search) {
        const { SearchService } = ChromeUtils.importESModule("moz-src:///toolkit/components/search/SearchService.sys.mjs");
        const engine = await SearchService.getDefault();
        this._open(engine.getSubmission(it.search).uri.spec, newTab ? "tab" : "current");
      } else if (it.url) {
        this._open(it.url, newTab ? "tab" : "current");
        if (it.readLater) this._removeReadLater(it.url);
      }
    } catch (e) {
      console.error("Comix command failed:", e);
    }
  },

  /* ---------- Read Later ---------- */
  /* v1.7: QR code for the current page (localhost → LAN address) */
  async showQR() {
    const browser = gBrowser.selectedBrowser;
    const uri = browser.currentURI;
    let url = uri.spec;
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(uri.host)) {
      try {
        const dns = Cc["@mozilla.org/network/dns-service;1"].getService(Ci.nsIDNSService);
        const rec = await new Promise((res, rej) => dns.asyncResolve(dns.myHostName, Ci.nsIDNSService.RESOLVE_TYPE_DEFAULT,
          Ci.nsIDNSService.RESOLVE_DISABLE_IPV6, null, { onLookupComplete: (r, record, status) => (Components.isSuccessCode(status) ? res(record) : rej(status)) },
          Services.tm.mainThread, {}));
        rec.QueryInterface(Ci.nsIDNSAddrRecord);
        let ip = "";
        while (rec.hasMore()) { const a = rec.getNextAddrAsString(); if (!a.startsWith("127.") && !a.startsWith("169.254.")) { ip = a; break; } }
        if (ip) {
          url = uri.mutate().setHost(ip).finalize().spec;
          this._toast("Using your computer's address " + ip + " — start the dev server with --host so phones can reach it");
        }
      } catch (e) { console.error("Comix QR LAN address:", e); }
    }
    const SharingUtils = window.SharingUtils ?? ChromeUtils.importESModule("moz-src:///browser/components/sharing/SharingUtils.sys.mjs").SharingUtils;
    SharingUtils.showQRCodePanel(window, browser, url);
  },
  saveForLater() {
    const b = gBrowser.selectedBrowser;
    const url = b.currentURI.spec;
    if (!/^https?:/.test(url)) return this._toast("Only web pages can be saved for later.");
    const list = this._json(this.PREF_READLATER, []).filter(r => r.url !== url);
    list.unshift({ url, title: gBrowser.selectedTab.label, added: Date.now() });
    this._setJson(this.PREF_READLATER, list.slice(0, 200));
    this._toast("Saved for later. Find it with Ctrl+K.");
  },
  _removeReadLater(url) {
    this._setJson(this.PREF_READLATER, this._json(this.PREF_READLATER, []).filter(r => r.url !== url));
  },

  /* ---------- Site Notes ---------- */
  _noteCard: null,
  _currentHost() {
    const uri = gBrowser.selectedBrowser.currentURI;
    return /^https?$/.test(uri.scheme) ? this._host(uri) : "";
  },
  showNote(force) {
    const host = this._currentHost();
    if (!host) { if (force) this._toast("Notes work on websites only."); return; }
    if (!this._noteCard) {
      const card = this._h("div", { id: "comix-note", hidden: "true" });
      const head = this._h("div", { class: "note-head" });
      const title = this._h("span", { class: "note-title" });
      const close = this._h("button", { class: "note-close", title: "Hide note" }, "×");
      close.addEventListener("click", () => { card.hidden = true; });
      head.append(title, close);
      const ta = this._h("textarea", { class: "note-text", placeholder: "Write a note for this site…" });
      ta.addEventListener("input", () => {
        const notes = this._json(this.PREF_NOTES, {});
        const h = card.dataset.host;
        if (ta.value.trim()) notes[h] = ta.value; else delete notes[h];
        this._setJson(this.PREF_NOTES, notes);
      });
      card.append(head, ta);
      document.getElementById("browser").append(card);
      this._noteCard = card;
    }
    const card = this._noteCard;
    card.dataset.host = host;
    card.querySelector(".note-title").textContent = "Note · " + host;
    card.querySelector(".note-text").value = this._json(this.PREF_NOTES, {})[host] || "";
    card.hidden = false;
    if (force) card.querySelector(".note-text").focus();
  },
  _syncNote() {
    const host = this._currentHost();
    const has = host && this._json(this.PREF_NOTES, {})[host];
    if (has) this.showNote(false);
    else if (this._noteCard && !this._noteCard.contains(document.activeElement)) this._noteCard.hidden = true;
  },

  /* ---------- toast ---------- */
  _toast(text) {
    const t = this._h("div", { class: "comix-toast" }, text);
    document.getElementById("browser").append(t);
    setTimeout(() => t.remove(), 2600);
  },
};

window.addEventListener("load", () => {
  try { ComixCommandBar.init(); } catch (e) { console.error("Comix command bar failed:", e); }
}, { once: true });
