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
