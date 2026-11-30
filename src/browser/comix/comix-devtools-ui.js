/* Comix developer tools — window UI (v1.6). Developed by Rotexit (rotexit.com)
 *  - JS error badge in the address bar (roadmap 56): red count, click opens the console
 *  - Web Vitals HUD toggle (roadmap 55) — Ctrl+K "Web Vitals"
 *  - Right-click "Copy element" → as image / HTML / CSS (roadmap 66)
 *  - Network log → .har file (roadmap 69) — Ctrl+K "HAR"
 * The page side lives in ComixDevChild.sys.mjs, the actor and HAR recorder in ComixDev.sys.mjs. */
"use strict";

var ComixDevUI = {
  _mod: null,
  _errors: new WeakMap(), // browser -> {count, last}
  _hudOn: new WeakSet(),
  _badge: null,

  get mod() {
    return (this._mod ??= ChromeUtils.importESModule("chrome://browser/content/comix/ComixDev.sys.mjs"));
  },

  init() {
    this.mod.ComixDev.init();
    this._addBadge();
    this._addContextMenu();
    gBrowser.tabContainer.addEventListener("TabSelect", () => this._refresh());
    gBrowser.addTabsProgressListener({
      onLocationChange: (browser, wp, req, loc, flags) => {
        if (!wp?.isTopLevel || (flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT)) return;
        // Markdown preview (roadmap 65): local .md files open rendered in about:comix-md
        if (loc?.schemeIs("file") && /\.(md|markdown|mdown)$/i.test(loc.filePath) &&
            Services.prefs.getBoolPref("comix.dev.markdownPreview", true)) {
          try {
            const path = loc.QueryInterface(Ci.nsIFileURL).file.path;
            browser.ownerGlobal.setTimeout(() => browser.fixupAndLoadURIString(
              "about:comix-md?file=" + encodeURIComponent(path),
              { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }), 0);
          } catch (e) { console.error("Comix markdown redirect:", e); }
        }
        this._errors.delete(browser);
        this._hudOn.delete(browser);
        if (browser === gBrowser.selectedBrowser) this._paint();
      },
    });
  },

  _actor(browser = gBrowser.selectedBrowser) {
    try { return browser.browsingContext?.currentWindowGlobal?.getActor("ComixDev"); } catch { return null; }
  },

  /* ---------- JS error badge ---------- */
  onErrors(browser, data) {
    this._errors.set(browser, data);
    if (browser === gBrowser.selectedBrowser) this._paint();
  },
  async _refresh() {
    const actor = this._actor();
    if (actor) {
      try { this._errors.set(gBrowser.selectedBrowser, await actor.sendQuery("ComixDev:getErrors")); } catch {}
    }
    this._paint();
  },
  _addBadge() {
    const anchor = document.getElementById("page-action-buttons");
    if (!anchor) return;
    const b = document.createXULElement("hbox");
    b.id = "comix-jserrors";
    b.className = "urlbar-page-action";
    b.setAttribute("role", "button");
    b.hidden = true;
    const l = document.createXULElement("label");
    b.append(l);
    b.addEventListener("click", e => { if (e.button === 0) this.openConsole(); });
    anchor.prepend(b);
    this._badge = b;
  },
  _paint() {
    if (!this._badge) return;
    const e = this._errors.get(gBrowser.selectedBrowser);
    const n = e?.count || 0;
    this._badge.hidden = !n || !Services.prefs.getBoolPref("comix.dev.errorBadge", true);
    this._badge.firstChild.value = `⚠ ${n > 99 ? "99+" : n}`;
    this._badge.setAttribute("tooltiptext", `${n} JavaScript error${n === 1 ? "" : "s"} on this page.${e?.last ? "\nLast: " + e.last : ""}\nClick to open the console.`);
  },
  openConsole() {
    const key = document.getElementById("key_webconsole") || document.getElementById("key_toggleToolbox");
    if (key) { key.doCommand(); return; }
    try {
      const { require } = ChromeUtils.importESModule("resource://devtools/shared/loader/Loader.sys.mjs");
      require("devtools/client/framework/devtools").gDevTools.showToolboxForTab(gBrowser.selectedTab, { toolId: "webconsole" });
    } catch (e) { console.error("Comix: open console", e); }
  },

  /* ---------- Web Vitals HUD ---------- */
  hudIsOn() { return this._hudOn.has(gBrowser.selectedBrowser); },
  async toggleHud() {
    const actor = this._actor();
    if (!actor) return this._toast("The Web Vitals HUD works on web pages only.");
    const on = !this.hudIsOn();
    await actor.sendQuery("ComixDev:hud", { on });
    on ? this._hudOn.add(gBrowser.selectedBrowser) : this._hudOn.delete(gBrowser.selectedBrowser);
    this._toast(on ? "Web Vitals HUD on" : "Web Vitals HUD off");
  },

  /* ---------- Copy element ---------- */
  _addContextMenu() {
    const menu = document.getElementById("contentAreaContextMenu");
    if (!menu) return;
    const sep = document.createXULElement("menuseparator");
    sep.id = "comix-copyel-sep";
    const m = document.createXULElement("menu");
    m.id = "comix-copyel";
    m.setAttribute("label", "Copy element");
    const p = document.createXULElement("menupopup");
    for (const [mode, label] of [["image", "As image (PNG)"], ["html", "As HTML"], ["css", "As CSS (computed)"]]) {
      const it = document.createXULElement("menuitem");
      it.setAttribute("label", label);
      it.addEventListener("command", () => this.copyElement(mode));
      p.append(it);
    }
    m.append(p);
    // v1.6 fix: appending at the end left two separators next to each other
    // (Firefox's own trailing separator + ours). Now it sits right after Inspect,
    // with the other developer items, and needs no separator of its own.
    // menu.append(sep, m);
    const inspect = document.getElementById("context-inspect");
    if (inspect) inspect.after(m); else menu.append(sep, m);
    menu.addEventListener("popupshowing", e => {
      if (e.target !== menu) return;
      const web = /^(https?|file)$/.test(gBrowser.selectedBrowser.currentURI?.scheme) && Services.prefs.getBoolPref("comix.dev.copyElement", true);
      // sep.hidden = m.hidden = !web;
      m.hidden = !web || (inspect ? inspect.hidden : false);
      sep.hidden = !!inspect || !web;
    });
  },
  async copyElement(mode) {
    const browser = gBrowser.selectedBrowser;
    const actor = this._actor(browser);
    if (!actor) return;
    try {
      if (mode === "html" || mode === "css") {
        const r = await actor.sendQuery("ComixDev:element", { mode });
        if (!r) return this._toast("Right-click an element first.");
        Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(r.text);
        return this._toast(mode === "html" ? "Element HTML copied" : "Element CSS copied");
      }
      const r = await actor.sendQuery("ComixDev:element", { mode: "rect" });
      if (!r || r.width < 1 || r.height < 1) return this._toast("That element has no size to capture.");
      const bmp = await browser.browsingContext.currentWindowGlobal.drawSnapshot(
        new DOMRect(r.x, r.y, r.width, r.height), r.dpr || 1, "white");
      const canvas = document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
      canvas.width = bmp.width; canvas.height = bmp.height;
      canvas.getContext("2d").drawImage(bmp, 0, 0);
      const blob = await new Promise(res => canvas.toBlob(res, "image/png"));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      this._toast(`Element copied as image (${bmp.width}×${bmp.height})`);
    } catch (e) {
      console.error("Comix copy element:", e);
      this._toast("Couldn't copy that element.");
    }
  },

  /* ---------- HAR ---------- */
  harIsOn() { return this.mod.ComixHar.isRecording(gBrowser.selectedBrowser); },
  harStart(reload = true) {
    this.mod.ComixHar.start(gBrowser.selectedBrowser);
    this._toast("Recording network for this tab… use Ctrl+K → “Save network log (HAR)” when done.");
    if (reload) BrowserCommands.reloadSkipCache();
  },
  async harSave() {
    const browser = gBrowser.selectedBrowser;
    const rec = this.mod.ComixHar.stop(browser);
    if (!rec) return this._toast("Not recording. Start with Ctrl+K → “Record network (HAR)”.");
    const host = browser.currentURI?.host || "page";
    const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
    const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    fp.init(window.browsingContext, "Save network log", Ci.nsIFilePicker.modeSave);
    fp.defaultString = `${host}-${stamp}.har`;
    fp.appendFilter("HAR files", "*.har");
    const res = await new Promise(r => fp.open(r));
    if (res === Ci.nsIFilePicker.returnCancel) return this._toast("HAR not saved (recording stopped).");
    await IOUtils.writeUTF8(fp.file.path, this.mod.ComixHar.toHar(rec, browser.contentTitle));
    this._toast(`Saved ${rec.entries.length} requests to ${fp.file.leafName}`);
  },

  /* ---------- Auto-reload a local file on change (roadmap 34) ---------- */
  _watches: new WeakMap(), // browser -> {timer, mtime}
  watchIsOn() { return this._watches.has(gBrowser.selectedBrowser); },
  toggleWatch() {
    const browser = gBrowser.selectedBrowser;
    const w = this._watches.get(browser);
    if (w) { clearInterval(w.timer); this._watches.delete(browser); return this._toast("Auto-reload off"); }
    let path;
    try { path = browser.currentURI.QueryInterface(Ci.nsIFileURL).file.path; } catch { return; }
    // watch the file and, for an .html page, every file in its folder (CSS/JS next to it)
    const dir = PathUtils.parent(path);
    const state = { mtime: 0, timer: 0 };
    const newest = async () => {
      let t = 0;
      try {
        for (const child of await IOUtils.getChildren(dir)) {
          if (!/\.(html?|css|js|mjs|json|svg|png|jpe?g|webp)$/i.test(child)) continue;
          t = Math.max(t, (await IOUtils.stat(child)).lastModified || 0);
        }
      } catch {}
      return t;
    };
    newest().then(t => { state.mtime = t; });
    state.timer = setInterval(async () => {
      if (!browser.isConnected) { clearInterval(state.timer); return; }
      const t = await newest();
      if (state.mtime && t > state.mtime) { state.mtime = t; browser.reloadWithFlags(Ci.nsIWebNavigation.LOAD_FLAGS_BYPASS_CACHE); }
      else if (!state.mtime) state.mtime = t;
    }, 1000);
    this._watches.set(browser, state);
    this._toast("Auto-reload on: the page reloads when files in its folder change");
  },

  /* ---------- Page report: tech stack, SEO, accessibility (roadmap 57-59) ---------- */
  async inspect() {
    const actor = this._actor();
    if (!actor) return this._toast("The page report works on web pages only.");
    try {
      const r = await actor.sendQuery("ComixDev:inspect");
      if (!r) return this._toast("Couldn't read this page.");
      this.mod.ComixDev.lastReport = r;
      openTrustedLinkIn("about:comix-tools#report", "tab");
    } catch (e) {
      console.error("Comix page report:", e);
      this._toast("Couldn't read this page.");
    }
  },

  /* ---------- Screenshot & draw (roadmap 24) ----------
   * Captures what you see in the tab and opens it in about:comix-tools#annotate
   * (pen, highlighter, arrow, box, text, blur; copy or save). */
  async screenshot() {
    const browser = gBrowser.selectedBrowser;
    const wg = browser.browsingContext?.currentWindowGlobal;
    if (!wg) return this._toast("Nothing to capture here.");
    try {
      const scale = window.devicePixelRatio || 1;
      const bmp = await wg.drawSnapshot(null, scale, "white");
      const canvas = document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      canvas.getContext("2d").drawImage(bmp, 0, 0);
      this.mod.ComixDev.lastShot = { url: canvas.toDataURL("image/png"), title: browser.contentTitle || "", scale };
      openTrustedLinkIn("about:comix-tools#annotate", "tab");
    } catch (e) {
      console.error("Comix screenshot:", e);
      this._toast("Couldn't take a screenshot of this page.");
    }
  },

  /* ---------- Dev Profile (roadmap 35) ----------
   * A separate "Developer" profile with developer settings, so your normal profile stays as it is:
   * Developer mode, cache off with DevTools, Browser Toolbox, dark DevTools, no add-on suggestions. */
  async createDevProfile() {
    try {
      const { SelectableProfileService: S } = ChromeUtils.importESModule("resource:///modules/profiles/SelectableProfileService.sys.mjs");
      const existing = (await S.getAllProfiles()).find(p => p.name === "Developer");
      if (existing) { S.launchInstance(existing, ["about:comix-tools"]); return this._toast("Opening your Developer profile…"); }
      const profile = await S.createNewProfile(false);
      profile.name = "Developer";
      const dir = (await profile.rootDir).path;
      const prefs = {
        "comix.mode": "developer", "comix.dev.errorBadge": true, "comix.dev.copyElement": true,
        "devtools.cache.disabled": true, "devtools.chrome.enabled": true, "devtools.debugger.remote-enabled": true,
        "devtools.theme": "dark", "devtools.webconsole.persistlog": true, "devtools.netmonitor.persistlog": true,
        "browser.urlbar.trimURLs": false, "view_source.wrap_long_lines": true,
        "extensions.htmlaboutaddons.recommendations.enabled": false, "browser.startup.homepage": "about:comix-tools",
      };
      const js = "// Comix Developer profile (created by Ctrl+K → Developer profile)\n" +
        Object.entries(prefs).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join("\n") + "\n";
      await IOUtils.writeUTF8(PathUtils.join(dir, "user.js"), js);
      S.launchInstance(profile, ["about:comix-tools"]);
      this._toast("Created a Developer profile — it opens in its own window");
    } catch (e) {
      console.error("Comix dev profile:", e);
      this._toast("Couldn't create the Developer profile.");
    }
  },

  _toast(t) { window.ComixCommandBar?._toast?.(t); },
};

window.addEventListener("load", () => {
  try { ComixDevUI.init(); } catch (e) { console.error("Comix dev tools UI failed:", e); }
}, { once: true });
