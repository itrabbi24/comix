/* Comix Updates — checks rotexit.com once a day for a newer Comix and offers it.
 * Developed by rotexit (rotexit.com)
 *
 * Fetches comix.update.url (default https://rotexit.com/comix/update.json), expected:
 *   { "version": "1.5.0", "url": "https://rotexit.com/comix/Comix-1.5.0-Setup.exe",
 *     "notes": "What's new…" }
 * If "version" is newer than comix.version, a bar in the browser window offers the
 * download (the user starts it; nothing is installed silently). Turn off with
 * comix.update.enabled = false. Errors (no server yet, offline) are ignored. */

const PREF_ON = "comix.update.enabled";
const PREF_URL = "comix.update.url";
const PREF_LAST = "comix.update.lastCheck";
const DAY = 24 * 60 * 60;

function newer(a, b) {
  const pa = String(a).split(".").map(n => parseInt(n, 10) || 0);
  const pb = String(b).split(".").map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
}

const UPDATE_PAGE = "chrome://browser/content/comix/update.html";

export const ComixUpdate = {
  /* v1.7 in-browser update: download the installer with progress, then install. */
  download: null,
  file: "",
  async startDownload(onProgress) {
    const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
    const info = this.latest;
    if (!info?.available) throw new Error("No update to download");
    const name = info.url.split("/").pop().replace(/[^\w.-]/g, "") || `Comix-${info.version}-Setup.exe`;
    this.file = PathUtils.join(PathUtils.tempDir, name);
    if (this.download && !this.download.stopped) return this.download;
    this.download = await Downloads.createDownload({ source: info.url, target: this.file });
    this.download.onchange = () => onProgress?.(this.download);
    this.download.start().catch(() => onProgress?.(this.download));
    return this.download;
  },
  /** Starts the installer and closes Comix so it can replace the files. */
  install() {
    const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    f.initWithPath(this.file);
    if (!f.exists()) throw new Error("The update file is missing. Download it again.");
    // v1.7.2: f.launch() did nothing for the installer (user: "download hoy but update hoyna").
    // Start it through Windows Explorer instead: Explorer handles the admin (UAC) prompt and the
    // SmartScreen screen. f.launch() stays as a fallback.
    // f.launch();
    try {
      const ex = Services.dirsvc.get("WinD", Ci.nsIFile);
      ex.append("explorer.exe");
      const p = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
      p.init(ex);
      p.runw(false, [this.file]);
    } catch (e) {
      console.error("Comix update: explorer start failed, using launch()", e);
      f.launch();
    }
    // give Windows a moment to show the installer before Comix closes
    const t = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
    t.initWithCallback(() => Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit), 1500, Ci.nsITimer.TYPE_ONE_SHOT);
    this._quitTimer = t;
  },

  _started: false,
  latest: null,

  init() {
    if (this._started) return;
    this._started = true;
    if (!Services.prefs.getBoolPref(PREF_ON, true)) return;
    // v1.7.2: check every time Comix opens (user: an update should show as soon as the browser opens),
    // then once a day while it stays open. Old "once a day, counted across restarts" timer kept below.
    // const last = Services.prefs.getIntPref(PREF_LAST, 0);
    // const wait = Math.max(30, last + DAY - Date.now() / 1000); // first check 30s after start
    // t.initWithCallback(() => this.check(), wait * 1000, Ci.nsITimer.TYPE_ONE_SHOT);
    const first = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
    first.initWithCallback(() => this.check(), 5000, Ci.nsITimer.TYPE_ONE_SHOT);
    const t = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
    t.initWithCallback(() => this.check(), DAY * 1000, Ci.nsITimer.TYPE_REPEATING_SLACK);
    this._first = first;
    this._t = t;
  },

  get currentVersion() { return Services.prefs.getStringPref("comix.version", "0"); },

  /** Returns {available, version, url, notes} or {available:false, error}. */
  async check({ notify = true } = {}) {
    Services.prefs.setIntPref(PREF_LAST, Math.floor(Date.now() / 1000));
    try {
      // v1.7.5: rotexit.com first; if it fails (its bot check answers HTML instead of JSON),
      // fall back to the latest GitHub release.
      let info;
      try { info = await this._fromRotexit(); } catch (e) { info = await this._fromGitHub(); }
      const available = newer(info.version, this.currentVersion);
      this.latest = { available, version: info.version, url: info.url, notes: info.notes || "" };
      if (available && notify) this._notify();
      return this.latest;
    } catch (e) {
      return { available: false, error: String(e.message || e) };
    }
  },

  async _fromRotexit() {
    const url = Services.prefs.getStringPref(PREF_URL, "https://rotexit.com/comix/update.json");
    const res = await fetch(url, { cache: "no-store", credentials: "omit" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const info = JSON.parse(await res.text()); // throws on an HTML challenge page
    if (!info?.version || !/^https:\/\//.test(info.url || "")) throw new Error("bad update info");
    return info;
  },

  async _fromGitHub() {
    const res = await fetch("https://api.github.com/repos/itrabbi24/comix/releases/latest",
      { cache: "no-store", credentials: "omit", headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const rel = await res.json();
    const setup = (rel.assets || []).find(a => /-Setup\.exe$/i.test(a.name));
    if (!rel.tag_name || !setup) throw new Error("bad release info");
    const notes = (rel.body || "").split("\n").filter(l => /^- /.test(l)).slice(0, 4).map(l => l.replace(/^- |\*\*/g, "")).join(" ");
    return { version: rel.tag_name.replace(/^v/, ""), url: setup.browser_download_url, notes };
  },

  _notify() {
    // v1.7.5: a slim Comix strip under the toolbar in every window (user wanted something small and calm)
    let shown = false;
    for (const w of Services.wm.getEnumerator("navigator:browser")) {
      try { if (w.ComixUpdateStrip) { w.ComixUpdateStrip.show(this.latest); shown = true; } } catch {}
    }
    if (shown) return;
    // old notification bar, kept as a fallback when the strip script is missing
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    if (!win?.gNotificationBox) return;
    const { version, url } = this.latest;
    win.gNotificationBox.appendNotification("comix-update", {
      label: `Comix ${version} is available. You have ${this.currentVersion}.`,
      priority: win.gNotificationBox.PRIORITY_INFO_MEDIUM,
    }, [
      // v1.7: open the Comix update page (download with progress, then install)
      // { label: "Download update", callback: () => { win.openTrustedLinkIn(url, "tab"); } },
      { label: "See update", callback: () => { win.switchToTabHavingURI(UPDATE_PAGE, true); } },
      { label: "Later" },
    ]);
  },
};
