/* Comix Browser lock (roadmap 74). Developed by rotexit (rotexit.com)
 * A PIN or password that has to be typed when Comix starts (and after "Lock now").
 * Keeps people out on a shared computer; it is not disk encryption — someone with
 * full access to the Windows account could still read the profile folder.
 * Stored as SHA-256(salt + PIN) in comix.lock.hash / comix.lock.salt. */

const HASH = "comix.lock.hash", SALT = "comix.lock.salt";
// v1.7.7: wrong-try counter and wait survive a restart (before, closing Comix reset them)
const TRIES = "comix.lock.tries", BLOCKED = "comix.lock.blockedUntil";
// v1.7.7: auto-lock after N idle minutes (0 = off)
const IDLE = "comix.lock.idleMinutes";

async function sha256(text) {
  const h = Cc["@mozilla.org/security/hash;1"].createInstance(Ci.nsICryptoHash);
  h.init(Ci.nsICryptoHash.SHA256);
  const bytes = new TextEncoder().encode(text);
  h.update(bytes, bytes.length);
  return [...h.finish(false)].map(c => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
}

export const ComixLock = {
  unlocked: false,       // for this run of Comix
  // _tries / _blockedUntil are stored in prefs since v1.7.7 (old in-memory fields kept as getters)
  get _tries() { return Services.prefs.getIntPref(TRIES, 0); },
  set _tries(v) { Services.prefs.setIntPref(TRIES, v); },
  get _blockedUntil() { return Number(Services.prefs.getStringPref(BLOCKED, "0")) || 0; },
  set _blockedUntil(v) { Services.prefs.setStringPref(BLOCKED, String(v)); },

  get enabled() { return !!Services.prefs.getStringPref(HASH, ""); },

  async setPin(pin) {
    const salt = Services.uuid.generateUUID().toString();
    Services.prefs.setStringPref(SALT, salt);
    Services.prefs.setStringPref(HASH, await sha256(salt + pin));
    this.unlocked = true;
  },

  async check(pin) {
    if (Date.now() < this._blockedUntil) return { ok: false, wait: Math.ceil((this._blockedUntil - Date.now()) / 1000) };
    const ok = (await sha256(Services.prefs.getStringPref(SALT, "") + pin)) === Services.prefs.getStringPref(HASH, "");
    if (ok) { this._tries = 0; this._blockedUntil = 0; return { ok: true }; }
    // after 5 wrong tries, wait 30 s (then 60 s, 90 s…)
    const t = this._tries + 1;
    this._tries = t;
    if (t % 5 === 0) this._blockedUntil = Date.now() + 30000 * (t / 5);
    return { ok: false, wait: 0 };
  },

  async remove(pin) {
    if (!(await this.check(pin)).ok) return false;
    Services.prefs.clearUserPref(HASH);
    Services.prefs.clearUserPref(SALT);
    return true;
  },

  async unlock(pin) {
    const r = await this.check(pin);
    if (r.ok) {
      this.unlocked = true;
      Services.obs.notifyObservers(null, "comix-lock-changed", "unlocked");
    }
    return r;
  },

  /* v1.7.7 Forgot PIN: the lock can be removed without the PIN, but only together with
   * everything someone could snoop on: open tabs, history, cookies/sign-ins and site data.
   * Bookmarks, settings and saved passwords stay (Windows asks for its own password
   * before saved passwords are shown). */
  async forgotReset() {
    const { Sanitizer } = ChromeUtils.importESModule("resource:///modules/Sanitizer.sys.mjs");
    await Sanitizer.sanitize(["history", "cookies", "cache", "siteSettings", "offlineApps", "formdata", "sessions", "downloads"], { ignoreTimespan: true });
    Services.prefs.clearUserPref(HASH);
    Services.prefs.clearUserPref(SALT);
    Services.prefs.clearUserPref(TRIES);
    Services.prefs.clearUserPref(BLOCKED);
    this.unlocked = true;
    Services.obs.notifyObservers(null, "comix-lock-changed", "reset");
  },

  /* v1.7.7 auto-lock: nsIUserIdleService tells us when Windows input has been idle for N minutes. */
  _idleMin: 0,
  _idleObs: null,
  initAutoLock() {
    if (this._autoInit) return;
    this._autoInit = true;
    const apply = () => {
      const idle = Cc["@mozilla.org/widget/useridleservice;1"].getService(Ci.nsIUserIdleService);
      if (this._idleObs) { try { idle.removeIdleObserver(this._idleObs, this._idleMin * 60); } catch {} this._idleObs = null; }
      this._idleMin = Services.prefs.getIntPref(IDLE, 0);
      if (this._idleMin > 0) {
        this._idleObs = { observe: (s, topic) => { if (topic === "idle") this.lockNow(); } };
        idle.addIdleObserver(this._idleObs, this._idleMin * 60);
      }
    };
    Services.prefs.addObserver(IDLE, apply);
    apply();
  },

  lockNow() {
    if (!this.enabled) return false;
    this.unlocked = false;
    Services.obs.notifyObservers(null, "comix-lock-changed", "locked");
    return true;
  },
};
