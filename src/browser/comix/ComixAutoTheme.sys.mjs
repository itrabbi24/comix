/* Comix auto day/night theme (roadmap 53). Developed by Rotexit (rotexit.com)
 * When comix.theme.auto is on: the day theme (comix.theme.day, default Daylight)
 * from comix.theme.dayStart (07:00) and the night theme (comix.theme.night,
 * default Aurora) from comix.theme.nightStart (18:30). Checked every 5 minutes. */

const P = "comix.theme.";

export const ComixAutoTheme = {
  _started: false,
  _timer: null,

  init() {
    if (this._started) return;
    this._started = true;
    Services.prefs.addObserver(P + "auto", () => this._sync());
    this._sync();
  },

  _minutes(pref, fallback) {
    const [h, m] = Services.prefs.getStringPref(P + pref, fallback).split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  },

  _sync() {
    this._timer?.cancel();
    this._timer = null;
    if (!Services.prefs.getBoolPref(P + "auto", false)) return;
    this._apply();
    this._timer = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
    this._timer.initWithCallback(() => this._apply(), 5 * 60 * 1000, Ci.nsITimer.TYPE_REPEATING_SLACK);
  },

  async _apply() {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const day = mins >= this._minutes("dayStart", "07:00") && mins < this._minutes("nightStart", "18:30");
    const name = Services.prefs.getStringPref(P + (day ? "day" : "night"), day ? "daylight" : "aurora");
    const id = `comix-${name}@rotexit.com`;
    try {
      const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
      const addon = await AddonManager.getAddonByID(id);
      if (addon && !addon.isActive) await addon.enable();
    } catch (e) { console.error("Comix auto theme:", e); }
  },
};
