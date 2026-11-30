/* Comix Focus Mode — block chosen sites for a while (25 / 50 minutes…).
 * Developed by rotexit (rotexit.com)
 *
 * While comix.focus.until (seconds since epoch) is in the future, opening a page on
 * a site from comix.focus.sites shows about:comix-focus instead. Pages already open
 * are switched to the focus page too. Only top-level pages are blocked, so embeds
 * (a YouTube video inside a course site) keep working. */

const PREF_SITES = "comix.focus.sites";
const PREF_UNTIL = "comix.focus.until";
const DEFAULT_SITES = "facebook.com,youtube.com,instagram.com,tiktok.com,x.com,twitter.com,reddit.com,netflix.com";

export const ComixFocus = {
  _started: false,
  _sites: new Set(),
  _timer: null,

  init() {
    if (this._started) return;
    this._started = true;
    Services.prefs.addObserver(PREF_SITES, () => this._readSites());
    Services.prefs.addObserver(PREF_UNTIL, () => this._sync());
    Services.obs.addObserver(this, "http-on-modify-request");
    this._readSites();
    this._sync();
  },

  get sites() { return [...this._sites]; },
  get until() { return Services.prefs.getIntPref(PREF_UNTIL, 0); },
  get active() { return this.until * 1000 > Date.now(); },
  get minutesLeft() { return Math.max(0, Math.ceil((this.until * 1000 - Date.now()) / 60000)); },

  start(minutes) {
    Services.prefs.setIntPref(PREF_UNTIL, Math.floor(Date.now() / 1000 + minutes * 60));
  },
  stop() {
    Services.prefs.setIntPref(PREF_UNTIL, 0);
  },
  setSites(list) {
    const clean = list.map(s => s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "")).filter(Boolean);
    Services.prefs.setStringPref(PREF_SITES, [...new Set(clean)].join(","));
  },

  _readSites() {
    const raw = Services.prefs.getStringPref(PREF_SITES, DEFAULT_SITES);
    this._sites = new Set(raw.split(",").map(s => s.trim().toLowerCase()).filter(Boolean));
  },

  _sync() {
    if (this._timer) { this._timer.cancel(); this._timer = null; }
    if (!this.active) {
      Services.obs.notifyObservers(null, "comix-focus-changed");
      return;
    }
    // when the time is up, tell open pages so they can update
    this._timer = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
    this._timer.initWithCallback(() => this._sync(), Math.max(1000, this.until * 1000 - Date.now() + 500), Ci.nsITimer.TYPE_ONE_SHOT);
    Services.obs.notifyObservers(null, "comix-focus-changed");
    this._closeBlockedPages();
  },

  isBlockedHost(host) {
    let h = (host || "").toLowerCase();
    while (h) {
      if (this._sites.has(h)) return true;
      const dot = h.indexOf(".");
      if (dot < 0) return false;
      h = h.slice(dot + 1);
    }
    return false;
  },

  _focusURL(host) {
    return "about:comix-focus?site=" + encodeURIComponent(host);
  },

  _load(browser, host) {
    try {
      browser.loadURI(Services.io.newURI(this._focusURL(host)), {
        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      });
    } catch (e) {
      console.error("Comix focus:", e);
    }
  },

  _closeBlockedPages() {
    for (const w of Services.wm.getEnumerator("navigator:browser")) {
      for (const tab of w.gBrowser?.tabs || []) {
        const uri = tab.linkedBrowser?.currentURI;
        if (!uri || !/^https?$/.test(uri.scheme)) continue;
        if (this.isBlockedHost(uri.host)) this._load(tab.linkedBrowser, uri.host);
      }
    }
  },

  observe(subject, topic) {
    if (topic !== "http-on-modify-request" || !this.active) return;
    let channel;
    try { channel = subject.QueryInterface(Ci.nsIHttpChannel); } catch { return; }
    const li = channel.loadInfo;
    if (!li || li.externalContentPolicyType !== Ci.nsIContentPolicy.TYPE_DOCUMENT) return;
    let host;
    try { host = channel.URI.host; } catch { return; }
    if (!this.isBlockedHost(host)) return;
    channel.cancel(Cr.NS_BINDING_ABORTED);
    const browser = li.browsingContext?.top?.embedderElement;
    if (browser) Services.tm.dispatchToMainThread(() => this._load(browser, host));
  },
};
