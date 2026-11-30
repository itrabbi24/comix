/* Comix Dark Pages — makes any website dark with one switch.
 * Developed by Rotexit (rotexit.com)
 *
 * A user stylesheet inverts page colours (and inverts pictures and videos back, so
 * they look normal). It only applies to http(s) pages, and never to sites listed in
 * comix.dark.exceptions (comma separated), e.g. sites that are already dark.
 * Prefs: comix.dark.enabled (bool), comix.dark.exceptions (string). */

const PREF_ON = "comix.dark.enabled";
const PREF_EXCEPT = "comix.dark.exceptions";

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const ComixDark = {
  _started: false,
  _uri: null,

  init() {
    if (this._started) return;
    this._started = true;
    Services.prefs.addObserver(PREF_ON, () => this._sync());
    Services.prefs.addObserver(PREF_EXCEPT, () => this._sync());
    this._sync();
  },

  get enabled() { return Services.prefs.getBoolPref(PREF_ON, false); },
  get exceptions() {
    return Services.prefs.getStringPref(PREF_EXCEPT, "").split(",").map(s => s.trim()).filter(Boolean);
  },
  isException(host) {
    const h = (host || "").replace(/^www\./, "");
    return this.exceptions.some(e => h === e || h.endsWith("." + e));
  },
  toggleSite(host) {
    const h = (host || "").replace(/^www\./, "");
    if (!h) return;
    const list = new Set(this.exceptions);
    list.has(h) ? list.delete(h) : list.add(h);
    Services.prefs.setStringPref(PREF_EXCEPT, [...list].join(","));
  },

  _css() {
    // http(s) pages, except the listed sites (and their subdomains)
    const ex = this.exceptions.map(escapeRe).join("|");
    const re = ex
      ? `^https?://(?!(?:[^/]*\\.)?(?:${ex})(?::\\d+)?/).*$`
      : "^https?://.*$";
    return `@-moz-document regexp("${re.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}") {
  html { filter: invert(0.9) hue-rotate(180deg) !important; background: #fff !important; }
  img, video, picture, canvas, iframe, embed, object, svg image,
  [style*="background-image"] { filter: invert(1) hue-rotate(180deg) !important; }
}`;
  },

  _sync() {
    const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
    if (this._uri && sss.sheetRegistered(this._uri, sss.USER_SHEET)) sss.unregisterSheet(this._uri, sss.USER_SHEET);
    this._uri = null;
    // v1.5.1: with a dark Comix theme, sites that support prefers-color-scheme
    // already render dark, and inverting them gave dark text on a dark page.
    // While Dark pages is on, ask every site for its light look (1 = light) so the
    // inversion always ends up dark; restore the browser default when it is off.
    const SCHEME = "layout.css.prefers-color-scheme.content-override";
    if (!this.enabled) {
      if (Services.prefs.getIntPref("comix.dark.setScheme", 0)) {
        Services.prefs.clearUserPref(SCHEME);
        Services.prefs.clearUserPref("comix.dark.setScheme");
      }
      return;
    }
    if (!Services.prefs.prefHasUserValue(SCHEME)) {
      Services.prefs.setIntPref(SCHEME, 1);
      Services.prefs.setIntPref("comix.dark.setScheme", 1);
    }
    this._uri = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(this._css()));
    sss.loadAndRegisterSheet(this._uri, sss.USER_SHEET);
  },
};
