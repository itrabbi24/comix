/* Comix usage mode: General or Developer. Developed by rotexit (rotexit.com)
 * Asked once on the Welcome screen (and switchable in about:comix).
 *  - General: a clean browser. Developer commands, the JS error badge, "Copy element"
 *    and the developer cards in about:comix are hidden.
 *  - Developer: all of that is shown, plus developer-friendly defaults (full URLs,
 *    console/network logs kept across reloads, wrapped view-source, DevTools button).
 * comix.mode is "" until the person picks; "" behaves like Developer so nothing
 * disappears for people who used Comix before modes existed. */

const PREF = "comix.mode";

// Prefs Developer mode turns on. General mode puts them back to the Comix default.
const DEV_PREFS = {
  "comix.dev.errorBadge": true,
  "comix.dev.copyElement": true,
  "browser.urlbar.trimURLs": false,
  "browser.urlbar.trimHttps": false,
  "devtools.webconsole.persistlog": true,
  "devtools.netmonitor.persistlog": true,
  "view_source.wrap_long_lines": true,
};
const GENERAL_PREFS = {
  "comix.dev.errorBadge": false,
  "comix.dev.copyElement": false,
};

export const ComixMode = {
  get mode() { return Services.prefs.getStringPref(PREF, ""); },
  get chosen() { return !!this.mode; },
  get isDev() { return this.mode !== "general"; },

  set(mode) {
    if (mode !== "general" && mode !== "developer") return;
    Services.prefs.setStringPref(PREF, mode);
    if (mode === "developer") {
      for (const [k, v] of Object.entries(DEV_PREFS)) Services.prefs.setBoolPref(k, v);
    } else {
      for (const k of Object.keys(DEV_PREFS)) Services.prefs.clearUserPref(k);
      for (const [k, v] of Object.entries(GENERAL_PREFS)) Services.prefs.setBoolPref(k, v);
    }
    this._toolbarButton(mode === "developer");
  },

  // The DevTools ("wrench") button in the toolbar, next to the address bar.
  _toolbarButton(show) {
    try {
      const { CustomizableUI } = ChromeUtils.importESModule("moz-src:///browser/components/customizableui/CustomizableUI.sys.mjs");
      const placed = CustomizableUI.getPlacementOfWidget("developer-button");
      if (show && !placed) CustomizableUI.addWidgetToArea("developer-button", CustomizableUI.AREA_NAVBAR);
      else if (!show && placed) CustomizableUI.removeWidgetFromArea("developer-button");
    } catch (e) {
      try {
        const { CustomizableUI } = ChromeUtils.importESModule("resource:///modules/CustomizableUI.sys.mjs");
        const placed = CustomizableUI.getPlacementOfWidget("developer-button");
        if (show && !placed) CustomizableUI.addWidgetToArea("developer-button", CustomizableUI.AREA_NAVBAR);
        else if (!show && placed) CustomizableUI.removeWidgetFromArea("developer-button");
      } catch (e2) { console.error("Comix mode toolbar button:", e2); }
    }
  },
};
