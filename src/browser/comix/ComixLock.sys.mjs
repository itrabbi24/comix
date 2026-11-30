/* Comix Browser lock (roadmap 74). Developed by rotexit (rotexit.com)
 * A PIN or password that has to be typed when Comix starts (and after "Lock now").
 * Keeps people out on a shared computer; it is not disk encryption — someone with
 * full access to the Windows account could still read the profile folder.
 * Stored as SHA-256(salt + PIN) in comix.lock.hash / comix.lock.salt. */

const HASH = "comix.lock.hash", SALT = "comix.lock.salt";

async function sha256(text) {
  const h = Cc["@mozilla.org/security/hash;1"].createInstance(Ci.nsICryptoHash);
  h.init(Ci.nsICryptoHash.SHA256);
  const bytes = new TextEncoder().encode(text);
  h.update(bytes, bytes.length);
  return [...h.finish(false)].map(c => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
}

export const ComixLock = {
  unlocked: false,       // for this run of Comix
  _tries: 0,
  _blockedUntil: 0,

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
    if (ok) { this._tries = 0; return { ok: true }; }
    // after 5 wrong tries, wait 30 s (then 60 s, 90 s…)
    if (++this._tries % 5 === 0) this._blockedUntil = Date.now() + 30000 * (this._tries / 5);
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

  lockNow() {
    if (!this.enabled) return false;
    this.unlocked = false;
    Services.obs.notifyObservers(null, "comix-lock-changed", "locked");
    return true;
  },
};
