/* Comix Tab Sleep — Developed by Rotexit (rotexit.com)
 * Loaded in every browser window (browser.xhtml). Every minute, unloads ("discards")
 * background tabs that have not been used for comix.tabs.sleep.afterMinutes, which
 * frees their RAM. A sleeping tab reloads when clicked.
 * Never sleeps: the selected tab, pinned tabs, tabs playing audio, tabs sharing
 * camera/mic/screen, or tabs that refuse to unload (e.g. unsaved form data). */
"use strict";

var ComixTabSleep = {
  _timer: null,

  init() {
    this._timer = setInterval(() => this.tick(), 20 * 1000);
    this._syncIndicator = () => {
      document.documentElement.toggleAttribute(
        "comix-sleep-indicator",
        Services.prefs.getBoolPref("comix.tabs.sleep.showIndicator", true)
      );
    };
    this._syncIndicator();
    Services.prefs.addObserver("comix.tabs.sleep.showIndicator", this._syncIndicator);
    window.addEventListener("load", () => this.addMenuItem(), { once: true });
    window.addEventListener(
      "unload",
      () => {
        clearInterval(this._timer);
        Services.prefs.removeObserver("comix.tabs.sleep.showIndicator", this._syncIndicator);
      },
      { once: true }
    );
  },

  // "Comix Settings" in the Tools menu (menu bar), opens about:comix
  addMenuItem() {
    const popup = document.getElementById("menu_ToolsPopup");
    if (!popup || document.getElementById("comix-settings-menuitem")) {
      return;
    }
    const item = document.createXULElement("menuitem");
    item.id = "comix-settings-menuitem";
    item.setAttribute("label", "Comix Settings");
    item.addEventListener("command", () => {
      switchToTabHavingURI("about:comix", true);
    });
    popup.prepend(item);
  },

  // Tabs that may be put to sleep, across all windows, least recently used first.
  sleepCandidates() {
    const tabs = [];
    for (const w of Services.wm.getEnumerator("navigator:browser")) {
      if (w.closed || !w.gBrowser) continue;
      for (const tab of w.gBrowser.tabs) {
        if (tab.selected || tab.pinned || tab.soundPlaying || tab.hasAttribute("sharing") ||
            !tab.linkedPanel || tab.hasAttribute("pending")) continue;
        tabs.push({ tab, gBrowser: w.gBrowser });
      }
    }
    return tabs.sort((a, b) => (a.tab.lastAccessed || 0) - (b.tab.lastAccessed || 0));
  },

  async totalMemoryMB() {
    const info = await ChromeUtils.requestProcInfo();
    let total = info.memory || 0;
    for (const c of info.children) total += c.memory || 0;
    return total / (1024 * 1024);
  },

  // RAM Guard: keep Comix under comix.ramguard.limitMB by sleeping the oldest tabs.
  // Runs only in the most recent window so several windows don't all act at once.
  async ramGuard() {
    if (!Services.prefs.getBoolPref("comix.ramguard.enabled", true) ||
        Services.wm.getMostRecentWindow("navigator:browser") !== window || this._guarding) {
      return;
    }
    this._guarding = true;
    try {
      const limit = Math.max(512, Services.prefs.getIntPref("comix.ramguard.limitMB", 2048));
      let slept = 0;
      for (const { tab, gBrowser: gb } of this.sleepCandidates()) {
        if ((await this.totalMemoryMB()) <= limit || slept >= 5) break;
        if (gb.discardBrowser(tab) !== false) slept++;
        await new Promise(r => setTimeout(r, 1500)); // let the process release memory
      }
    } catch (e) {
      console.error("Comix RAM Guard:", e);
    } finally {
      this._guarding = false;
    }
  },

  tick() {
    this.ramGuard();
    if (!Services.prefs.getBoolPref("comix.tabs.sleep.enabled", true)) {
      return;
    }
    const minutes = Math.max(1, Services.prefs.getIntPref("comix.tabs.sleep.afterMinutes", 30));
    const cutoff = Date.now() - minutes * 60 * 1000;
    for (const tab of gBrowser.tabs) {
      if (
        tab.selected ||
        tab.pinned ||
        tab.soundPlaying ||
        tab.hasAttribute("sharing") ||
        !tab.linkedPanel || // already asleep
        (tab.lastAccessed || Date.now()) > cutoff
      ) {
        continue;
      }
      try {
        gBrowser.discardBrowser(tab);
      } catch (e) {
        console.error("Comix Tab Sleep:", e);
      }
    }
  },
};

ComixTabSleep.init();

// Comix Ad Blocker: one app-wide instance (module singleton), started by the first window.
try {
  ChromeUtils.importESModule("chrome://browser/content/comix/ComixAdBlock.sys.mjs").ComixAdBlock.init();
} catch (e) {
  console.error("Comix ad blocker failed to start:", e);
}

// Comix New Tab: new tabs open about:comix-newtab (turn off with comix.newtab.enabled = false).
try {
  const NEWTAB = "about:comix-newtab";
  if (!gInitialPages.includes(NEWTAB)) gInitialPages.push(NEWTAB);
  const { AboutNewTab } = ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs");
  if (Services.prefs.getBoolPref("comix.newtab.enabled", true)) {
    if (AboutNewTab.newTabURL !== NEWTAB) AboutNewTab.newTabURL = NEWTAB;
  } else if (AboutNewTab.newTabURL === NEWTAB) {
    AboutNewTab.resetNewTabURL();
  }
} catch (e) {
  console.error("Comix new tab setup failed:", e);
}

// Comix look for built-in pages (Settings, Add-ons, ...): one app-wide user sheet.
try {
  const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
  const sheet = Services.io.newURI("chrome://browser/content/comix/comix-content.css");
  if (!sss.sheetRegistered(sheet, sss.USER_SHEET)) sss.loadAndRegisterSheet(sheet, sss.USER_SHEET);
} catch (e) {
  console.error("Comix page style failed:", e);
}

// Comix Downloads: "Show all downloads", Ctrl+Shift+Y and Library > Downloads open
// about:comix-downloads (turn off with comix.downloads.enabled = false).
try {
  if (Services.prefs.getBoolPref("comix.downloads.enabled", true) && window.BrowserCommands) {
    const firefoxDownloadsUI = BrowserCommands.downloadsUI.bind(BrowserCommands);
    BrowserCommands.downloadsUI = function () {
      if (!Services.prefs.getBoolPref("comix.downloads.enabled", true)) return firefoxDownloadsUI();
      switchToTabHavingURI("about:comix-downloads", true, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
    };
  }
} catch (e) {
  console.error("Comix downloads hook failed:", e);
}

// Make sure all Comix themes are installed. Firefox only does this from its own welcome
// screen or about:addons; installing an already-installed version is a no-op.
ChromeUtils.importESModule("resource:///modules/BuiltInThemes.sys.mjs")
  .BuiltInThemes.ensureBuiltInThemes()
  .catch(e => console.error("Comix themes install failed:", e));

// Comix Focus Mode, Dark Pages and Updates: app-wide module singletons.
for (const name of ["ComixFocus", "ComixDark", "ComixUpdate"]) {
  try {
    ChromeUtils.importESModule(`chrome://browser/content/comix/${name}.sys.mjs`)[name].init();
  } catch (e) {
    console.error(`${name} failed to start:`, e);
  }
}
