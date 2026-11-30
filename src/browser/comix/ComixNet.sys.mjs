/* Comix network features. Developed by rotexit (rotexit.com)
 *  - Data meter (roadmap 26/44): bytes downloaded this month, in total and per site;
 *    optional monthly limit (comix.data.limitGB) with a warning at 80% and 100%.
 *  - Request rules (roadmap 60): block, redirect or add a header for matching URLs.
 *    Rules live in comix.rules (JSON array of {on, match, action, value, header}).
 *    match: text the URL contains, or a pattern with * wildcards. */

const MONTH = () => new Date().toISOString().slice(0, 7);

function globToRe(m) {
  return new RegExp("^" + m.split("*").map(s => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$", "i");
}

export const ComixNet = {
  _started: false,
  _month: "",
  _bytes: 0,
  _sites: {},
  _dirty: false,
  _rules: [],

  init() {
    if (this._started) return;
    this._started = true;
    this._load();
    Services.obs.addObserver(this, "http-on-stop-request");
    Services.obs.addObserver(this, "http-on-modify-request");
    Services.obs.addObserver(() => this._save(), "quit-application-granted");
    Services.prefs.addObserver("comix.rules", () => this._readRules());
    this._readRules();
    this._timer = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
    this._timer.initWithCallback(() => this._save(), 60000, Ci.nsITimer.TYPE_REPEATING_SLACK);
  },

  /* ---------- data meter ---------- */
  _load() {
    this._month = Services.prefs.getStringPref("comix.data.month", MONTH());
    this._bytes = Number(Services.prefs.getStringPref("comix.data.bytes", "0")) || 0;
    try { this._sites = JSON.parse(Services.prefs.getStringPref("comix.data.sites", "{}")); } catch { this._sites = {}; }
    // v1.7: drop engine background hosts saved by older versions
    for (const h of Object.keys(this._sites)) if (/(^|\.)(mozilla\.(com|org|net)|firefox[a-z-]*\.com|mozaws\.net|openh264\.org)$/.test(h)) delete this._sites[h];
    this._rollMonth();
  },
  _rollMonth() {
    if (this._month === MONTH()) return;
    this._month = MONTH();
    this._bytes = 0;
    this._sites = {};
    Services.prefs.setIntPref("comix.data.warned", 0);
    this._dirty = true;
  },
  _save() {
    if (!this._dirty) return;
    this._dirty = false;
    const top = Object.entries(this._sites).sort((a, b) => b[1] - a[1]).slice(0, 60);
    this._sites = Object.fromEntries(top);
    Services.prefs.setStringPref("comix.data.month", this._month);
    Services.prefs.setStringPref("comix.data.bytes", String(this._bytes));
    Services.prefs.setStringPref("comix.data.sites", JSON.stringify(this._sites));
  },
  get usage() {
    this._rollMonth();
    return { month: this._month, bytes: this._bytes, sites: { ...this._sites } };
  },
  reset() {
    this._bytes = 0; this._sites = {}; this._dirty = true;
    Services.prefs.setIntPref("comix.data.warned", 0);
    this._save();
  },

  _count(ch) {
    let size = 0;
    try { size = Number(ch.transferSize) || 0; } catch {}
    if (!size) { try { size = Math.max(0, ch.contentLength); } catch {} }
    if (!size) return;
    this._rollMonth();
    this._bytes += size;
    let site = "";
    try {
      const top = ch.loadInfo?.browsingContext?.top?.currentWindowGlobal?.documentURI;
      site = top?.host || ch.URI.host;
      site = Services.eTLD.getBaseDomainFromHost(site);
    } catch {}
    // v1.7: the engine's own background traffic is not "your" data use per site
    if (site && /(^|\.)(mozilla\.(com|org|net)|firefox[a-z-]*\.com|mozaws\.net|openh264\.org|services\.mozilla\.com)$/.test(site)) site = "";
    if (site) this._sites[site] = (this._sites[site] || 0) + size;
    this._dirty = true;
    this._checkLimit();
  },
  _checkLimit() {
    const gb = Services.prefs.getIntPref("comix.data.limitGB", 0);
    if (!gb) return;
    const pct = this._bytes / (gb * 1024 ** 3) * 100;
    const warned = Services.prefs.getIntPref("comix.data.warned", 0);
    const level = pct >= 100 ? 100 : pct >= 80 ? 80 : 0;
    if (!level || level <= warned) return;
    Services.prefs.setIntPref("comix.data.warned", level);
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    win?.gNotificationBox?.appendNotification("comix-data-limit", {
      label: level === 100
        ? `You have used your ${gb} GB data limit for this month. Turn on Data Saver to use less.`
        : `You have used 80% of your ${gb} GB data limit for this month.`,
      priority: win.gNotificationBox.PRIORITY_WARNING_MEDIUM,
    }, [{ label: "Open Comix Settings", callback: () => { win.switchToTabHavingURI("about:comix#data", true); } }]);
  },

  /* ---------- request rules ---------- */
  _readRules() {
    let list = [];
    try { list = JSON.parse(Services.prefs.getStringPref("comix.rules", "[]")); } catch {}
    this._rules = (Array.isArray(list) ? list : []).filter(r => r?.on && r.match).map(r => ({
      ...r, test: r.match.includes("*") ? (re => u => re.test(u))(globToRe(r.match)) : u => u.includes(r.match),
    }));
  },
  _applyRules(ch) {
    if (!this._rules.length) return;
    const url = ch.URI.spec;
    for (const r of this._rules) {
      if (!r.test(url)) continue;
      if (r.action === "block") { ch.cancel(Cr.NS_ERROR_ABORT); return; }
      if (r.action === "redirect" && /^https?:\/\//i.test(r.value || "") && r.value !== url) {
        try { ch.redirectTo(Services.io.newURI(r.value)); } catch (e) { console.error("Comix rule redirect:", e); }
        return;
      }
      if (r.action === "header" && r.header) {
        try { ch.setRequestHeader(r.header, r.value || "", false); } catch {}
      }
    }
  },

  observe(subject, topic) {
    let ch;
    try { ch = subject.QueryInterface(Ci.nsIHttpChannel); } catch { return; }
    if (topic === "http-on-stop-request") this._count(ch);
    else if (topic === "http-on-modify-request") this._applyRules(ch);
  },
};
