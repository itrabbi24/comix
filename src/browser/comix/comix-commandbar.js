/* Comix Command Bar (Ctrl+K), Read Later and Site Notes.
 * Loaded in every browser window (browser.xhtml). Developed by Rotexit (rotexit.com)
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
  _onKey(e) {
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
      C("Bookmarks", () => PlacesCommandHook.showPlacesOrganizer("AllBookmarks")),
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
    const dark = mod("ComixDark");
    cmds.push(C(dark.enabled ? "Dark pages off" : "Dark pages on", () => Services.prefs.setBoolPref("comix.dark.enabled", !dark.enabled), "Look"));
    const host = this._currentHost();
    if (host && dark.enabled) cmds.push(C(dark.isException(host) ? `Dark pages on for ${host}` : `Dark pages off for ${host}`, () => dark.toggleSite(host), "Look"));
    cmds.push(C("Check for Comix updates", async () => {
      const r = await mod("ComixUpdate").check();
      this._toast(r.available ? `Comix ${r.version} is available` : r.error ? "Couldn't check for updates right now" : "Comix is up to date");
    }));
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
      D("Copy page as cURL command", () => {
        copy(`curl '${gBrowser.selectedBrowser.currentURI.spec.replace(/'/g, "'\\''")}' -H 'User-Agent: ${navigator.userAgent}'`);
        this._toast("Copied cURL command");
      }),
    );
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
    for (const [id, name] of [["aurora", "Aurora"], ["midnight", "Midnight"], ["ocean", "Ocean"], ["forest", "Forest"], ["graphite", "Graphite"], ["ember", "Ember"], ["daylight", "Daylight"], ["cloud", "Cloud"], ["mint", "Mint"], ["sky", "Sky"], ["rose", "Rose"], ["sunset", "Sunset"]]) {
      cmds.push(C(`Theme: ${name}`, async () => {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        (await AddonManager.getAddonByID(`comix-${id}@rotexit.com`))?.enable();
      }, "Theme"));
    }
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
