/* Comix Ad Blocker — built in, no extension needed. Developed by Rotexit (rotexit.com)
 *
 * How it works (kept small on purpose, to stay light on RAM and CPU):
 *  - Network: an "http-on-modify-request" observer in the parent process cancels
 *    third-party requests to known ad-serving domains. Pages you open yourself
 *    (top-level documents) are never blocked.
 *  - Look: a small user stylesheet hides empty ad slots (Google ad tags, etc.).
 *  - Sites listed in comix.adblock.allowlist are never filtered.
 *  - Strict tracking protection (on by default) already blocks most trackers;
 *    this list focuses on ad networks.
 * Loaded once per app as a module singleton (see comix-tabsleep.js).
 */

const PREF_ENABLED = "comix.adblock.enabled";
const PREF_ALLOW = "comix.adblock.allowlist";
const PREF_TOTAL = "comix.adblock.blockedTotal";

// Ad-serving domains. A request matches if its host is the domain or a subdomain.
const AD_DOMAINS = [
  // Google ad serving
  "doubleclick.net", "googlesyndication.com", "googleadservices.com", "adservice.google.com",
  "pagead2.googlesyndication.com", "googletagservices.com", "imasdk.googleapis.com",
  // Large ad exchanges / SSPs / DSPs
  "adnxs.com", "adsrvr.org", "rubiconproject.com", "pubmatic.com", "openx.net", "criteo.com",
  "criteo.net", "casalemedia.com", "indexww.com", "smartadserver.com", "contextweb.com",
  "advertising.com", "adform.net", "adition.com", "yieldmo.com", "sharethrough.com",
  "triplelift.com", "3lift.com", "teads.tv", "media.net", "amazon-adsystem.com",
  "bidswitch.net", "spotxchange.com", "spotx.tv", "springserve.com", "lijit.com",
  "sovrn.com", "33across.com", "gumgum.com", "districtm.io", "emxdgt.com", "adkernel.com",
  "smaato.net", "inmobi.com", "mopub.com", "applovin.com", "unityads.unity3d.com",
  "adcolony.com", "vungle.com", "chartboost.com", "ironsrc.mobi", "supersonicads.com",
  "yieldlab.net", "improvedigital.com", "360yield.com", "admixer.net", "adtelligent.com",
  "onetag-sys.com", "rhythmone.com", "1rx.io", "undertone.com", "zemanta.com",
  "outbrain.com", "taboola.com", "revcontent.com", "mgid.com", "content.ad", "nativo.com",
  "adblade.com", "plista.com", "ligatus.com", "adsterra.com", "propellerads.com",
  "popads.net", "popcash.net", "adcash.com", "exoclick.com", "juicyads.com",
  "trafficjunky.net", "hilltopads.net", "clickadu.com", "admaven.com", "ad-maven.com",
  "pushground.com", "richpush.co", "evadav.com", "adskeeper.com", "adskeeper.co.uk",
  "bidvertiser.com", "infolinks.com", "chitika.com", "buysellads.com", "carbonads.net",
  "zedo.com", "serving-sys.com", "flashtalking.com", "innovid.com", "tremorhub.com",
  "yahoo.adserver.com", "ads.yahoo.com", "adtech.de", "atdmt.com", "adroll.com",
  "adtechus.com", "mathtag.com", "turn.com", "dotomi.com", "conversantmedia.com",
  "demdex.net", "everesttech.net", "rfihub.com", "sitescout.com", "simpli.fi",
  "adhigh.net", "adgrx.com", "adzerk.net", "ads-twitter.com", "ads.linkedin.com",
  "an.facebook.com", "ads.tiktok.com", "ads.pinterest.com", "ads.reddit.com",
  "adsafeprotected.com", "moatads.com", "doubleverify.com", "2mdn.net",
  "quantserve.com", "scorecardresearch.com", "zergnet.com", "yieldlove.com",
  "adition.net", "adspirit.de", "adup-tech.com", "vidoomy.com", "connatix.com",
  "primis.tech", "aniview.com", "adpushup.com", "ezoic.net", "ezodn.com",
  "mediavine.com", "adthrive.com", "freestar.io", "pubnation.com", "setupad.net",
];

// Hides leftover ad slots. Kept to selectors that only ad code uses, so normal
// page content is not hidden by mistake.
const COSMETIC_CSS = `
ins.adsbygoogle, .adsbygoogle, [id^="google_ads_iframe"], [id^="div-gpt-ad"],
iframe[src*="doubleclick.net"], iframe[src*="googlesyndication.com"],
iframe[src*="amazon-adsystem.com"], iframe[id^="google_ads_"],
div[data-google-query-id], .trc_rbox_container, .OUTBRAIN, [id^="taboola-"],
amp-ad, amp-embed[type="taboola"], amp-embed[type="outbrain"]
{ display: none !important; }`;

const CANCEL_STATUS = Cr.NS_ERROR_CONTENT_BLOCKED ?? Cr.NS_ERROR_ABORT;

export const ComixAdBlock = {
  _started: false,
  _enabled: false,
  _domains: new Set(AD_DOMAINS),
  _allow: new Set(),
  _sheet: null,
  sessionBlocked: 0,
  // v1.5.1: ads blocked per page, keyed by the top page's innerWindowId (a new
  // page load gets a new id, so counts start again at 0). Read by the
  // address-bar shield (comix-adblock-ui.js).
  _perPage: new Map(),
  pageCount(innerWindowId) { return this._perPage.get(innerWindowId) || 0; },
  _unsaved: 0,
  _saveTimer: null,

  init() {
    if (this._started) return;
    this._started = true;
    this._sheet = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(COSMETIC_CSS));
    Services.prefs.addObserver(PREF_ENABLED, () => this._sync());
    Services.prefs.addObserver(PREF_ALLOW, () => this._readAllow());
    Services.obs.addObserver(() => this._flush(), "quit-application-granted");
    this._readAllow();
    this._sync();
    // v1.6 filter lists: load a little after start-up so it doesn't slow the first window
    Services.prefs.addObserver("comix.adblock.lists", () => this._loadLists());
    const t = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
    t.initWithCallback(() => this._loadLists(), 15000, Ci.nsITimer.TYPE_ONE_SHOT);
    this._listTimer = t;
  },

  get enabled() { return this._enabled; },
  get totalBlocked() { return Services.prefs.getIntPref(PREF_TOTAL, 0) + this._unsaved; },

  _readAllow() {
    const raw = Services.prefs.getStringPref(PREF_ALLOW, "");
    this._allow = new Set(raw.split(/[\s,]+/).map(s => s.trim().toLowerCase().replace(/^www\./, "")).filter(Boolean));
  },

  _sync() {
    const on = Services.prefs.getBoolPref(PREF_ENABLED, true);
    if (on === this._enabled) return;
    this._enabled = on;
    const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
    if (on) {
      Services.obs.addObserver(this, "http-on-modify-request");
      if (!sss.sheetRegistered(this._sheet, sss.USER_SHEET)) sss.loadAndRegisterSheet(this._sheet, sss.USER_SHEET);
    } else {
      Services.obs.removeObserver(this, "http-on-modify-request");
      if (sss.sheetRegistered(this._sheet, sss.USER_SHEET)) sss.unregisterSheet(this._sheet, sss.USER_SHEET);
    }
  },

  /* ---------- v1.6 filter lists (roadmap 51) ----------
   * With comix.adblock.lists on, the domain rules ("||ads.example.com^") of EasyList and
   * EasyPrivacy are added to Comix's own list. Downloaded at most once a week into
   * comix-filters.txt in the profile; rules with paths or options are skipped (Comix
   * only blocks whole third-party hosts), and "@@||host^" exceptions are respected. */
  _extra: new Set(),
  LISTS: ["https://easylist.to/easylist/easylist.txt", "https://easylist.to/easylist/easyprivacy.txt"],
  get _listFile() { return PathUtils.join(PathUtils.profileDir, "comix-filters.txt"); },
  async _loadLists(force = false) {
    if (!Services.prefs.getBoolPref("comix.adblock.lists", false)) { this._extra = new Set(); return 0; }
    let text = "";
    try {
      const st = await IOUtils.stat(this._listFile);
      if (!force && Date.now() - st.lastModified < 7 * 864e5) text = await IOUtils.readUTF8(this._listFile);
    } catch {}
    if (!text) {
      const domains = new Set(), except = new Set();
      for (const url of this.LISTS) {
        try {
          const res = await fetch(url, { cache: "no-store", credentials: "omit" });
          if (!res.ok) continue;
          for (const line of (await res.text()).split("\n")) {
            const m = /^(@@)?\|\|([a-z0-9.-]+\.[a-z]{2,})\^(\$third-party)?\s*$/.exec(line.trim());
            if (m) (m[1] ? except : domains).add(m[2]);
          }
        } catch (e) { console.error("Comix filter list:", url, e); }
      }
      for (const d of except) domains.delete(d);
      if (!domains.size) return this._extra.size; // offline: keep what we have
      text = [...domains].join("\n");
      await IOUtils.writeUTF8(this._listFile, text);
    }
    this._extra = new Set(text.split("\n").filter(Boolean));
    Services.prefs.setIntPref("comix.adblock.listCount", this._extra.size);
    return this._extra.size;
  },

  /** True when host is an ad domain (or a subdomain of one). */
  isAdHost(host) {
    let h = host.toLowerCase();
    while (h) {
      if (this._domains.has(h) || this._extra.has(h)) return true;
      const dot = h.indexOf(".");
      if (dot < 0) return false;
      h = h.slice(dot + 1);
    }
    return false;
  },

  _baseDomain(host) {
    try { return Services.eTLD.getBaseDomainFromHost(host); } catch { return host; }
  },

  /** Host of the page (top-level site) that made the request, if known. */
  _topWindowId(loadInfo) {
    try {
      const bc = loadInfo.browsingContext || BrowsingContext.get(loadInfo.browsingContextID);
      return bc?.top?.currentWindowGlobal?.innerWindowId || 0;
    } catch { return 0; }
  },

  _topHost(loadInfo) {
    try {
      const bc = loadInfo.browsingContext || BrowsingContext.get(loadInfo.browsingContextID);
      const uri = bc?.top?.currentWindowGlobal?.documentURI;
      if (uri?.host) return uri.host;
    } catch {}
    try { return loadInfo.loadingPrincipal?.host || loadInfo.triggeringPrincipal?.host || ""; } catch { return ""; }
  },

  isAllowed(host) {
    if (!host || !this._allow.size) return false;
    const h = host.toLowerCase().replace(/^www\./, "");
    return this._allow.has(h) || this._allow.has(this._baseDomain(h));
  },

  observe(subject) {
    let channel;
    try { channel = subject.QueryInterface(Ci.nsIHttpChannel); } catch { return; }
    const loadInfo = channel.loadInfo;
    if (!loadInfo || loadInfo.externalContentPolicyType === Ci.nsIContentPolicy.TYPE_DOCUMENT) return;
    let host;
    try { host = channel.URI.host; } catch { return; }
    if (!host || !this.isAdHost(host)) return;
    const top = this._topHost(loadInfo);
    if (!top || top === host) return; // only third-party requests; system loads have no top page
    if (this._baseDomain(top) === this._baseDomain(host)) return;
    if (this.isAllowed(top)) return;
    channel.cancel(CANCEL_STATUS);
    this.sessionBlocked++;
    this._unsaved++;
    const wid = this._topWindowId(loadInfo);
    if (wid) {
      this._perPage.set(wid, (this._perPage.get(wid) || 0) + 1);
      if (this._perPage.size > 500) this._perPage.delete(this._perPage.keys().next().value);
      Services.obs.notifyObservers(null, "comix-adblock-blocked", String(wid));
    }
    if (!this._saveTimer) {
      this._saveTimer = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
      this._saveTimer.initWithCallback(() => this._flush(), 60000, Ci.nsITimer.TYPE_ONE_SHOT);
    }
  },

  _flush() {
    this._saveTimer = null;
    if (!this._unsaved) return;
    Services.prefs.setIntPref(PREF_TOTAL, Services.prefs.getIntPref(PREF_TOTAL, 0) + this._unsaved);
    this._unsaved = 0;
  },

  /** Add or remove a site from the allowlist. */
  setAllowed(host, allowed) {
    const h = this._baseDomain(host.toLowerCase().replace(/^www\./, ""));
    const set = new Set(this._allow);
    allowed ? set.add(h) : set.delete(h);
    Services.prefs.setStringPref(PREF_ALLOW, [...set].sort().join(","));
  },
};
