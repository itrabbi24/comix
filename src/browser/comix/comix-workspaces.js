/* Comix Workspaces — named sets of tabs (Personal, Work, Study…) in one window.
 * Loaded in every browser window (browser.xhtml). Developed by rotexit (rotexit.com)
 *
 * Each tab remembers its workspace (SessionStore custom value "comix-ws", so it
 * survives restarts). Switching hides the other workspaces' tabs (gBrowser.hideTab)
 * and puts them to sleep so they use no memory. Pinned tabs show in every workspace.
 * The list of workspace names lives in pref comix.workspaces (JSON array). */
"use strict";

var ComixWorkspaces = {
  PREF: "comix.workspaces",
  KEY: "comix-ws",
  current: null,
  _button: null,

  get names() {
    try {
      const list = JSON.parse(Services.prefs.getStringPref(this.PREF, ""));
      if (Array.isArray(list) && list.length) return list;
    } catch {}
    return ["Personal"];
  },
  set names(list) {
    Services.prefs.setStringPref(this.PREF, JSON.stringify([...new Set(list)]));
  },

  init() {
    this.current = SessionStore.getCustomWindowValue(window, this.KEY) || this.names[0];
    this._addButton();
    gBrowser.tabContainer.addEventListener("TabOpen", e => {
      if (!this._wsOf(e.target)) this._setWs(e.target, this.current);
    });
    // Tabs restored from the last session: re-apply which ones are visible.
    SessionStore.promiseAllWindowsRestored.then(() => this.show(this.current, { quiet: true }));
    Services.prefs.addObserver(this.PREF, () => this._paintButton());
  },

  _wsOf(tab) { return SessionStore.getCustomTabValue(tab, this.KEY) || ""; },
  _setWs(tab, name) { SessionStore.setCustomTabValue(tab, this.KEY, name); },

  /** Switch this window to workspace `name`. */
  show(name, { quiet = false } = {}) {
    if (!this.names.includes(name)) this.names = [...this.names, name];
    // untagged tabs (from before Workspaces existed) join the current workspace
    for (const t of gBrowser.tabs) if (!this._wsOf(t)) this._setWs(t, this.current);
    this.current = name;
    SessionStore.setCustomWindowValue(window, this.KEY, name);

    const mine = gBrowser.tabs.filter(t => t.pinned || this._wsOf(t) === name);
    if (!mine.some(t => !t.pinned)) {
      const t = gBrowser.addTrustedTab(AboutNewTab.newTabURL || "about:newtab");
      this._setWs(t, name);
      mine.push(t);
    }
    const target = mine.find(t => !t.pinned) || mine[0];
    if (!mine.includes(gBrowser.selectedTab)) gBrowser.selectedTab = target;
    for (const t of mine) gBrowser.showTab(t);
    for (const t of gBrowser.tabs) {
      if (mine.includes(t)) continue;
      gBrowser.hideTab(t);
      if (t.linkedPanel && !t.soundPlaying) {
        try { gBrowser.discardBrowser(t); } catch {}
      }
    }
    this._paintButton();
    if (!quiet) ComixCommandBar?._toast?.(`Workspace: ${name}`);
  },

  create() {
    const name = this._ask("Name for the new workspace (for example Work or Study):");
    if (!name) return;
    this.names = [...this.names, name];
    this.show(name);
  },
  rename() {
    const name = this._ask("New name for this workspace:", this.current);
    if (!name || name === this.current) return;
    for (const t of gBrowser.tabs) if (this._wsOf(t) === this.current) this._setWs(t, name);
    this.names = this.names.map(n => (n === this.current ? name : n));
    this.current = name;
    SessionStore.setCustomWindowValue(window, this.KEY, name);
    this._paintButton();
  },
  remove() {
    if (this.names.length < 2) return;
    const old = this.current;
    const next = this.names.find(n => n !== old);
    // its tabs move to the next workspace, nothing is closed
    for (const t of gBrowser.tabs) if (this._wsOf(t) === old) this._setWs(t, next);
    this.names = this.names.filter(n => n !== old);
    this.show(next);
  },
  moveTab(tab, name) {
    this._setWs(tab, name);
    if (name !== this.current) {
      if (tab.selected) {
        const other = gBrowser.visibleTabs.find(t => t !== tab && !t.pinned);
        if (other) gBrowser.selectedTab = other;
        else gBrowser.selectedTab = gBrowser.addTrustedTab(AboutNewTab.newTabURL || "about:newtab");
      }
      gBrowser.hideTab(tab);
    }
  },
  _ask(text, value = "") {
    const out = { value };
    const ok = Services.prompt.prompt(window, "Comix Workspaces", text, out, null, {});
    const v = (out.value || "").trim().slice(0, 30);
    return ok && v ? v : null;
  },

  /* ---------- toolbar button + menu ---------- */
  _addButton() {
    const strip = document.getElementById("TabsToolbar-customization-target");
    if (!strip) return;
    const btn = document.createXULElement("toolbarbutton");
    btn.id = "comix-workspaces-button";
    btn.setAttribute("type", "menu");
    btn.setAttribute("tooltiptext", "Workspaces");
    btn.classList.add("toolbarbutton-1", "chromeclass-toolbar-additional");
    const popup = document.createXULElement("menupopup");
    popup.addEventListener("popupshowing", () => this._fillMenu(popup));
    btn.append(popup);
    strip.prepend(btn);
    this._button = btn;
    this._paintButton();
  },
  _paintButton() {
    if (this._button) this._button.setAttribute("label", "▦ " + this.current);
  },
  _fillMenu(popup) {
    popup.textContent = "";
    const item = (label, fn, checked) => {
      const m = document.createXULElement("menuitem");
      m.setAttribute("label", label);
      if (checked !== undefined) { m.setAttribute("type", "radio"); if (checked) m.setAttribute("checked", "true"); }
      m.addEventListener("command", fn);
      popup.append(m);
      return m;
    };
    for (const n of this.names) {
      const count = gBrowser.tabs.filter(t => !t.pinned && this._wsOf(t) === n).length;
      item(`${n}  (${count})`, () => this.show(n), n === this.current);
    }
    popup.append(document.createXULElement("menuseparator"));
    item("New workspace…", () => this.create());
    item("Rename this workspace…", () => this.rename());
    if (this.names.length > 1) {
      item("Remove this workspace (keeps its tabs)", () => this.remove());
      const move = document.createXULElement("menu");
      move.setAttribute("label", "Move this tab to");
      const mp = document.createXULElement("menupopup");
      for (const n of this.names) {
        if (n === this.current) continue;
        const m = document.createXULElement("menuitem");
        m.setAttribute("label", n);
        m.addEventListener("command", () => this.moveTab(gBrowser.selectedTab, n));
        mp.append(m);
      }
      move.append(mp);
      popup.append(move);
    }
  },
};

window.addEventListener("load", () => {
  try { ComixWorkspaces.init(); } catch (e) { console.error("Comix workspaces failed:", e); }
}, { once: true });
