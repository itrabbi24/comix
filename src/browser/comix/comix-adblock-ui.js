/* Comix ad-blocker shield in the address bar (v1.5.1).
 * Developed by Rotexit (rotexit.com)
 *
 * Shows how many ads were blocked on the current page. Click to turn ad
 * blocking off/on for this site (comix.adblock.allowlist) and reload. */
"use strict";

var ComixAdShield = {
  _box: null,
  _num: null,
  get _ab() {
    return ChromeUtils.importESModule("chrome://browser/content/comix/ComixAdBlock.sys.mjs").ComixAdBlock;
  },

  init() {
    const anchor = document.getElementById("page-action-buttons");
    if (!anchor) return;
    const box = document.createXULElement("hbox");
    box.id = "comix-adshield";
    box.className = "urlbar-page-action";
    box.setAttribute("role", "button");
    box.setAttribute("tabindex", "0");
    const icon = document.createXULElement("image");
    icon.className = "urlbar-icon";
    icon.id = "comix-adshield-icon";
    const num = document.createXULElement("label");
    num.id = "comix-adshield-count";
    box.append(icon, num);
    anchor.prepend(box);
    this._box = box;
    this._num = num;
    box.addEventListener("click", e => { if (e.button === 0) this.toggle(); });
    box.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") this.toggle(); });

    Services.obs.addObserver(this, "comix-adblock-blocked");
    Services.prefs.addObserver("comix.adblock.", this);
    gBrowser.tabContainer.addEventListener("TabSelect", () => this.update());
    gBrowser.addProgressListener({
      onLocationChange: (wp, req, loc, flags) => {
        if (!(flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT)) this.update();
      },
      QueryInterface: ChromeUtils.generateQI(["nsIWebProgressListener", "nsISupportsWeakReference"]),
    });
    window.addEventListener("unload", () => {
      Services.obs.removeObserver(this, "comix-adblock-blocked");
      Services.prefs.removeObserver("comix.adblock.", this);
    }, { once: true });
    this.update();
  },

  observe(subject, topic, data) {
    if (topic === "comix-adblock-blocked") {
      const wid = gBrowser.selectedBrowser.browsingContext?.currentWindowGlobal?.innerWindowId;
      if (String(wid) !== data) return;
    }
    this.update();
  },

  _host() {
    const uri = gBrowser.selectedBrowser.currentURI;
    return /^https?$/.test(uri?.scheme) ? uri.host : "";
  },

  update() {
    if (!this._box) return;
    const host = this._host();
    const ab = this._ab;
    if (!host || !ab.enabled) { this._box.hidden = true; return; }
    this._box.hidden = false;
    const allowed = ab.isAllowed(host);
    const wid = gBrowser.selectedBrowser.browsingContext?.currentWindowGlobal?.innerWindowId;
    const n = allowed ? 0 : ab.pageCount(wid);
    this._box.toggleAttribute("allowed", allowed);
    this._num.value = n ? String(n > 99 ? "99+" : n) : "";
    const site = host.replace(/^www\./, "");
    this._box.setAttribute("tooltiptext", allowed
      ? `Ads are allowed on ${site}. Click to block them again.`
      : `${n} ad${n === 1 ? "" : "s"} blocked on this page. Click to allow ads on ${site}.`);
  },

  toggle() {
    const host = this._host();
    if (!host) return;
    const ab = this._ab;
    const allow = !ab.isAllowed(host);
    ab.setAllowed(host, allow);
    window.ComixCommandBar?._toast?.(allow ? `Ads allowed on ${host.replace(/^www\./, "")}` : `Blocking ads on ${host.replace(/^www\./, "")} again`);
    BrowserCommands.reload();
  },
};

window.addEventListener("load", () => {
  try { ComixAdShield.init(); } catch (e) { console.error("Comix ad shield failed:", e); }
}, { once: true });
