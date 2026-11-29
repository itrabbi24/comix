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
    this._timer = setInterval(() => this.tick(), 60 * 1000);
    window.addEventListener("unload", () => clearInterval(this._timer), { once: true });
  },

  tick() {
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
