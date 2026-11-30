/* Comix menus (v1.7) — Developed by rotexit (rotexit.com)
 *
 * 1) Right-click menu: a "Comix" group (Read later, Note for this site, QR code,
 *    Screenshot & draw) right under the back/forward row. Firefox's own
 *    "Take Screenshot" is hidden because Comix Screenshot & draw replaces it.
 * 2) The Comix menu: replaces the ≡ button with our own panel — tiles for the
 *    Comix features, then the everyday browser items, then "All browser options"
 *    which still opens the full original menu, so nothing is lost.
 * Loaded from comix-tabsleep.js (loadSubScript) so no browser.xhtml patch is needed. */
"use strict";

var ComixMenus = {
  mod(n) { return ChromeUtils.importESModule(`chrome://browser/content/comix/${n}.sys.mjs`)[n]; },
  isWeb() { return /^(https?|file)$/.test(gBrowser.selectedBrowser.currentURI?.scheme || ""); },
  devMode() { return Services.prefs.getStringPref("comix.mode", "") !== "general"; },
  open(url) { switchToTabHavingURI(url, true); },

  /* ---------- 1) right-click menu ---------- */
  initContextMenu() {
    const menu = document.getElementById("contentAreaContextMenu");
    const anchor = document.getElementById("context-sep-navigation");
    if (!menu || !anchor) return;
    const items = [
      ["comix-ctx-readlater", "Save to Read later", () => ComixCommandBar.saveForLater()],
      ["comix-ctx-note", "Note for this site", () => ComixCommandBar.showNote(true)],
      ["comix-ctx-qr", "QR code for this page", () => ComixCommandBar.showQR()],
      ["comix-ctx-shot", "Screenshot and draw", () => window.ComixDevUI && ComixDevUI.screenshot()],
    ];
    const made = [];
    let after = anchor;
    for (const [id, label, fn] of items) {
      const m = document.createXULElement("menuitem");
      m.id = id;
      m.className = "comix-ctx";
      m.setAttribute("label", label);
      m.addEventListener("command", fn);
      after.after(m);
      after = m;
      made.push(m);
    }
    // v1.7: links → Comix Turbo (multi-part download)
    const turbo = document.createXULElement("menuitem");
    turbo.id = "comix-ctx-turbo";
    turbo.className = "comix-ctx";
    turbo.setAttribute("label", "Download with Comix Turbo");
    turbo.addEventListener("command", async () => {
      const url = window.gContextMenu?.linkURL;
      if (!url) return;
      try {
        const { ComixTurbo } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixTurbo.sys.mjs");
        await ComixTurbo.add(url);
        switchToTabHavingURI("about:comix-downloads", true);
      } catch (e) { console.error("Comix Turbo:", e); }
    });
    document.getElementById("context-savelink")?.before(turbo);
    const sep = document.createXULElement("menuseparator");
    sep.id = "comix-ctx-sep";
    after.after(sep);
    menu.addEventListener("popupshowing", e => {
      if (e.target !== menu) return;
      // only on the page itself (not on links, images, text fields or selections)
      const c = window.gContextMenu;
      const plain = !!c && !c.onLink && !c.onImage && !c.onTextInput && !c.isTextSelected && !c.onVideo && !c.onAudio && !c.onCanvas;
      const show = plain && this.isWeb();
      for (const m of made) m.hidden = !show;
      turbo.hidden = !(c?.onLink && /^https?:/.test(c.linkURL || ""));
      sep.hidden = !show;
    });
  },

  /* ---------- 2) the Comix menu (replaces ≡) ---------- */
  initMainMenu() {
    const target = document.getElementById("nav-bar-customization-target");
    if (!target || document.getElementById("comix-menu-button")) return;
    const btn = document.createXULElement("toolbarbutton");
    btn.id = "comix-menu-button";
    btn.className = "toolbarbutton-1 chromeclass-toolbar-additional";
    btn.setAttribute("tooltiptext", "Comix menu");
    btn.setAttribute("label", "Comix menu");
    const panel = document.createXULElement("panel");
    panel.id = "comix-menu-panel";
    panel.setAttribute("type", "arrow");
    panel.setAttribute("position", "bottomright topright");
    panel.setAttribute("noautofocus", "true");
    panel.addEventListener("popupshowing", e => { if (e.target === panel) this._fill(panel); });
    document.getElementById("mainPopupSet").append(panel);
    btn.addEventListener("command", () => panel.openPopup(btn, "bottomright topright", 0, 4));
    // put it where the ≡ button was. The ≡ button stays (0 px wide, see
    // comix-ui.css) so "All browser options" can still open the full menu there.
    const old = document.getElementById("PanelUI-button");
    if (old) old.before(btn); else target.append(btn);
  },

  _fill(panel) {
    const H = (tag, attrs = {}, ...kids) => {
      const el = document.createElementNS("http://www.w3.org/1999/xhtml", tag);
      for (const [k, v] of Object.entries(attrs)) {
        if (k === "onclick") el.addEventListener("click", () => { panel.hidePopup(); v(); });
        else if (k === "text") el.textContent = v;
        else el.setAttribute(k, v);
      }
      el.append(...kids);
      return el;
    };
    const tile = (glyph, label, fn, on = false) =>
      H("button", { class: "cm-tile" + (on ? " on" : ""), onclick: fn, title: label },
        H("span", { class: "cm-glyph", text: glyph }), H("span", { class: "cm-label", text: label }));
    const row = (label, fn, key = "") =>
      H("button", { class: "cm-row", onclick: fn }, H("span", { text: label }), H("kbd", { text: key }));

    const focus = this.mod("ComixFocus");
    const lock = this.mod("ComixLock");
    const bangla = Services.prefs.getBoolPref("comix.bangla.typing", false);
    const ver = Services.prefs.getStringPref("comix.version", "");
    const mode = Services.prefs.getStringPref("comix.mode", "") === "general" ? "General" : "Developer";

    const tiles = [
      tile("⌕", "Search all", () => ComixCommandBar.open()),
      tile("▦", "Workspaces", () => document.getElementById("comix-workspaces-button")?.click() ?? ComixCommandBar.open()),
      tile("◷", focus.active ? `Focus ${focus.minutesLeft}m` : "Focus", () => (focus.active ? focus.stop() : focus.start(25)), focus.active),
      tile("☆", "Read later", () => ComixCommandBar.open()),
      tile("✎", "Site note", () => ComixCommandBar.showNote(true)),
      tile("▣", "Screenshot", () => window.ComixDevUI && ComixDevUI.screenshot()),
      tile("▩", "QR code", () => ComixCommandBar.showQR()),
      tile("অ", bangla ? "বাংলা on" : "Bangla typing", () => Services.prefs.setBoolPref("comix.bangla.typing", !bangla), bangla),
      tile("⚿", lock.enabled ? "Lock now" : "Browser lock", () => (lock.enabled ? lock.lockNow() : this.open("about:comix#lock"))),
      tile("↓", "Downloads", () => this.open("about:comix-downloads")),
      tile("◐", "Themes", () => this.open("about:comix#themes")),
      tile("☄", "Comi Run", () => openTrustedLinkIn("about:comix-game", "tab")),
    ];
    // v1.7.5: Developer tools were hard to find (no API Studio at all, hidden in General mode).
    // Developer mode: full grid. General mode: one row that opens the Dev tools hub.
    const dev = this.devMode() ? [
      H("div", { class: "cm-title", text: "Developer" }),
      H("div", { class: "cm-grid" },
        tile("⇄", "API Studio", () => openTrustedLinkIn("about:comix-api", "tab")),
        tile("{ }", "Dev tools", () => this.open("about:comix-tools")),
        tile("▷", "Playground", () => openTrustedLinkIn("about:comix-play", "tab")),
        tile("✓", "Page report", () => window.ComixDevUI && ComixDevUI.inspect()),
        tile("⇵", "Network", () => openTrustedLinkIn("about:comix-network?bc=" + gBrowser.selectedBrowser.browsingContext.id, "tab")),
        tile("▭", "Devices", () => this.open("about:comix-devices")),
        tile(">_", "Console", () => window.ComixDevUI ? ComixDevUI.openConsole() : null)),
    ] : [
      H("div", { class: "cm-list" },
        row("Developer tools (API Studio, Playground…)", () => this.open("about:comix-tools"))),
    ];

    const zoom = Math.round((ZoomManager.getZoomForBrowser?.(gBrowser.selectedBrowser) ?? 1) * 100);
    panel.replaceChildren(H("div", { class: "cm-wrap" },
      H("div", { class: "cm-head" },
        H("img", { src: "chrome://branding/content/icon32.png", alt: "" }),
        H("b", { text: "Comix" }),
        H("span", { class: "cm-badge", text: mode }),
        H("button", { class: "cm-icon", title: "Comix Settings", onclick: () => this.open("about:comix"), text: "⚙" })),
      H("div", { class: "cm-grid" }, ...tiles),
      ...dev,
      H("div", { class: "cm-list" },
        row("New window", () => OpenBrowserWindow(), "Ctrl+N"),
        row("New private window", () => OpenBrowserWindow({ private: true }), "Ctrl+Shift+P"),
        row("History", () => PlacesCommandHook.showPlacesOrganizer("History"), "Ctrl+H"),
        row("Bookmarks", () => PlacesCommandHook.showPlacesOrganizer("AllBookmarks"), "Ctrl+Shift+O"),
        row("Find in page", () => gLazyFindCommand("onFindCommand"), "Ctrl+F"),
        row("Print", () => PrintUtils.startPrintWindow(gBrowser.selectedBrowser.browsingContext), "Ctrl+P")),
      H("div", { class: "cm-zoom" },
        H("span", { text: "Zoom" }),
        H("button", { class: "cm-icon", title: "Zoom out", onclick: () => FullZoom.reduce(), text: "−" }),
        H("button", { class: "cm-zoomval", title: "Reset zoom", onclick: () => FullZoom.reset(), text: zoom + "%" }),
        H("button", { class: "cm-icon", title: "Zoom in", onclick: () => FullZoom.enlarge(), text: "+" })),
      H("div", { class: "cm-list" },
        row("Help and what's new", () => this.open("about:comix-help")),
        row("Check for updates", () => this.open("chrome://browser/content/comix/update.html")),
        row("All browser options", () => PanelUI.show())),
      H("div", { class: "cm-foot", text: `Comix ${ver} · Developed by rotexit` })));
  },
};

window.addEventListener("load", () => {
  try { ComixMenus.initContextMenu(); } catch (e) { console.error("Comix context menu:", e); }
  try { ComixMenus.initMainMenu(); } catch (e) { console.error("Comix menu:", e); }
}, { once: true });

// test hook for screenshots (no keystrokes): comix.test.openMenu = true opens the menu after start
window.addEventListener("load", () => {
  if (!Services.prefs.getBoolPref("comix.test.openMenu", false)) return;
  setTimeout(() => document.getElementById("comix-menu-button")?.doCommand(), 7000);
}, { once: true });
window.addEventListener("load", () => {
  if (!Services.prefs.getBoolPref("comix.test.openCmd", false)) return;
  setTimeout(() => window.ComixCommandBar?.open(), 7000);
}, { once: true });

// v1.7: make sure the profile button is there even on builds whose browser.xhtml
// doesn't list comix-profiles-ui.js yet (its own load listener has already fired).
window.addEventListener("load", () => {
  if (window.ComixProfiles) return;
  try {
    Services.scriptloader.loadSubScript("chrome://browser/content/comix/comix-profiles-ui.js", window);
    window.ComixProfiles?.init();
  } catch (e) { console.error("Comix profiles:", e); }
}, { once: true });
// test hook: comix.test.click = "<element id>" clicks that toolbar button after start
window.addEventListener("load", () => {
  const id = Services.prefs.getStringPref("comix.test.click", "");
  if (id) setTimeout(() => { const b = document.getElementById(id); b?.open !== undefined ? (b.open = true) : b?.click(); }, 8000);
}, { once: true });
