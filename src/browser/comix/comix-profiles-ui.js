/* Comix Chrome-style profile button (roadmap 41). Developed by rotexit (rotexit.com)
 *
 * A round avatar (first letter of the profile name, in the profile's colour) at
 * the end of the toolbar. Its menu lists every profile — click one to open it in
 * its own window — plus "Add profile", "Manage profiles" and a Guest window
 * (a private window: nothing is kept after it is closed).
 * Uses Gecko's SelectableProfileService (browser.profiles.enabled). */
"use strict";

var ComixProfiles = {
  _btn: null,
  get svc() {
    return ChromeUtils.importESModule("resource:///modules/profiles/SelectableProfileService.sys.mjs").SelectableProfileService;
  },

  _color(name) {
    const palette = ["#6D5BFF", "#C447E0", "#FF8A3D", "#1FAD7A", "#2F8CFF", "#E0476B", "#8A55FF", "#00A3B4"];
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return palette[h % palette.length];
  },

  init() {
    const target = document.getElementById("nav-bar-customization-target");
    if (!target || !Services.prefs.getBoolPref("comix.profiles.button", true)) return;
    const btn = document.createXULElement("toolbarbutton");
    btn.id = "comix-profile-button";
    btn.className = "toolbarbutton-1 chromeclass-toolbar-additional";
    btn.setAttribute("type", "menu");
    btn.setAttribute("tooltiptext", "Profiles");
    const popup = document.createXULElement("menupopup");
    popup.id = "comix-profile-popup";
    popup.addEventListener("popupshowing", () => this._fill(popup));
    btn.append(popup);
    target.append(btn);
    this._btn = btn;
    this._paint();
  },

  _paint() {
    if (!this._btn) return;
    let name = "";
    try { name = this.svc.currentProfile?.name || ""; } catch {}
    const label = name || "Profile";
    this._btn.setAttribute("comix-initial", (label.trim()[0] || "P").toUpperCase());
    this._btn.style.setProperty("--comix-avatar", this._color(label));
    this._btn.setAttribute("tooltiptext", name ? `Profile: ${name}` : "Profiles");
  },

  async _fill(popup) {
    popup.textContent = "";
    const item = (label, fn, attrs = {}) => {
      const m = document.createXULElement("menuitem");
      m.setAttribute("label", label);
      for (const [k, v] of Object.entries(attrs)) m.setAttribute(k, v);
      if (fn) m.addEventListener("command", fn); else m.setAttribute("disabled", "true");
      popup.append(m);
      return m;
    };
    let list = [], cur = null;
    try { list = await this.svc.getAllProfiles(); cur = this.svc.currentProfile; } catch (e) { console.error("Comix profiles:", e); }
    if (cur) item(`● ${cur.name} (this window)`, null, { class: "comix-profile-current" });
    for (const p of list) {
      if (cur && p.id === cur.id) continue;
      const m = item(p.name, () => this.svc.launchInstance(p));
      m.style.setProperty("--comix-avatar", this._color(p.name));
      m.classList.add("comix-profile-item");
    }
    popup.append(document.createXULElement("menuseparator"));
    // v1.7: add / manage go to the Comix profile manager (names, rename, delete)
    // item("Add profile…", () => this.svc.createNewProfile());
    // item("Manage profiles", () => switchToTabHavingURI("about:profilemanager", true));
    // item("Comix profile settings", () => switchToTabHavingURI("about:comix#profiles", true));
    item("Add profile (e.g. Office, Personal)…", () => switchToTabHavingURI("about:comix#profiles-add", true));
    item("Manage profiles", () => switchToTabHavingURI("about:comix#profiles", true));
    item("Guest window (nothing is saved)", () => OpenBrowserWindow({ private: true }));
    this._paint();
  },
};

window.addEventListener("load", () => {
  try {
    ComixProfiles.init();
    dump(`[comix] profile button ${!!document.getElementById("comix-profile-button")} enabled=${ComixProfiles.svc.isEnabled}\n`);
  } catch (e) {
    console.error("Comix profile button failed:", e);
    dump(`[comix] profile button failed: ${e}\n`);
  }
}, { once: true });
