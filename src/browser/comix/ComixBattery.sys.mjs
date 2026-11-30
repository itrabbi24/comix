/* Comix Battery Saver (roadmap 25). Developed by rotexit (rotexit.com)
 * When the laptop runs on battery (and comix.battery.saver is on):
 *  - background tabs sleep after 10 minutes instead of 30 (comix-tabsleep.js asks sleepMinutes()),
 *  - animations are reduced (ui.prefersReducedMotion), unless the person set that pref themselves.
 * Everything goes back to normal when the charger is plugged in. */

const SAVER = "comix.battery.saver";
const MOTION = "ui.prefersReducedMotion";
const MARK = "comix.battery.setMotion";

export const ComixBattery = {
  _started: false,
  onBattery: false,

  async init(win) {
    if (this._started || !win?.navigator?.getBattery) return;
    this._started = true;
    try {
      const b = await win.navigator.getBattery();
      const update = () => this._set(!b.charging);
      b.addEventListener("chargingchange", update);
      Services.prefs.addObserver(SAVER, update);
      update();
    } catch (e) {
      console.error("Comix battery saver:", e);
    }
  },

  get enabled() { return Services.prefs.getBoolPref(SAVER, true); },

  sleepMinutes(normal) {
    return this.onBattery && this.enabled ? Math.min(normal, 10) : normal;
  },

  _set(onBattery) {
    this.onBattery = onBattery;
    const want = onBattery && this.enabled;
    if (want && !Services.prefs.prefHasUserValue(MOTION)) {
      Services.prefs.setIntPref(MOTION, 1);
      Services.prefs.setBoolPref(MARK, true);
    } else if (!want && Services.prefs.getBoolPref(MARK, false)) {
      Services.prefs.clearUserPref(MOTION);
      Services.prefs.clearUserPref(MARK);
    }
  },
};
