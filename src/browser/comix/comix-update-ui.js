/* Comix update strip (v1.7.5). Developed by rotexit (rotexit.com)
 * User: "show update available somewhere small — a minimal row under the tabs".
 * A slim row under the toolbar: "Comix 1.8 is ready · what's new" [Update] [×].
 * Update downloads right in the row (progress + speed), then "Restart to update".
 * Loaded into every browser window from comix-tabsleep.js. Replaces the old
 * notification-box bar (kept commented in ComixUpdate._notify). */
"use strict";

var ComixUpdateStrip = {
  get mod() { return ChromeUtils.importESModule("chrome://browser/content/comix/ComixUpdate.sys.mjs").ComixUpdate; },
  el: null,

  H(tag, attrs = {}, ...kids) {
    const e = document.createElementNS("http://www.w3.org/1999/xhtml", tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "text") e.textContent = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    e.append(...kids);
    return e;
  },

  show(info) {
    if (!info?.available) return;
    if (Services.prefs.getStringPref("comix.update.dismissed", "") === info.version && !this.mod.download) return;
    this.el?.remove();
    const H = this.H.bind(this);
    const notes = (info.notes || "").split(/[.\n]/)[0];
    this.el = H("div", { id: "comix-update-strip", role: "status" },
      H("img", { src: "chrome://branding/content/icon32.png", alt: "" }),
      H("span", { class: "cu-text" },
        H("b", { text: `Comix ${info.version} is ready` }),
        notes ? H("span", { class: "cu-notes", text: " · " + notes }) : ""),
      H("span", { class: "cu-bar", hidden: "" }, H("span", { class: "cu-fill" })),
      H("span", { class: "cu-status" }),
      H("button", { class: "cu-link", text: "What's new", onclick: () => switchToTabHavingURI("chrome://browser/content/comix/update.html", true) }),
      H("button", { class: "cu-go", text: "Update", onclick: () => this.start() }),
      H("button", { class: "cu-x", title: "Not now", "aria-label": "Not now", text: "×", onclick: () => this.dismiss(info.version) }));
    document.getElementById("navigator-toolbox").after(this.el);
    if (this.mod.download) this.start(); // already downloading in another window: show progress here too
  },

  async start() {
    const s = this.el;
    if (!s) return;
    const go = s.querySelector(".cu-go"), bar = s.querySelector(".cu-bar"), fill = s.querySelector(".cu-fill"), st = s.querySelector(".cu-status");
    const mb = n => (n / 1048576).toFixed(1) + " MB";
    const paint = d => {
      bar.hidden = false;
      s.classList.add("busy");
      fill.style.width = (d.hasProgress ? d.progress : 5) + "%";
      if (d.succeeded) {
        s.classList.remove("busy"); s.classList.add("ready");
        fill.style.width = "100%";
        st.textContent = "Downloaded";
        go.hidden = false; go.textContent = "Restart to update";
        go.onclick = () => { try { this.mod.install(); } catch (e) { st.textContent = e.message; } };
      } else if (d.error || d.canceled) {
        s.classList.remove("busy");
        st.textContent = "Download stopped";
        go.hidden = false; go.textContent = "Try again";
      } else {
        st.textContent = d.totalBytes ? `${d.progress}% · ${mb(d.currentBytes)} of ${mb(d.totalBytes)}${d.speed ? " · " + mb(d.speed) + "/s" : ""}` : mb(d.currentBytes);
      }
    };
    go.hidden = true;
    st.textContent = "Starting…";
    try { paint(await this.mod.startDownload(paint)); }
    catch (e) { st.textContent = e.message; go.hidden = false; go.textContent = "Try again"; }
  },

  dismiss(version) {
    Services.prefs.setStringPref("comix.update.dismissed", version); // ask again only for a newer version
    this.el?.remove(); this.el = null;
  },
};

// show it in this window if an update was already found (new windows)
try { const l = ComixUpdateStrip.mod.latest; if (l?.available) window.addEventListener("load", () => ComixUpdateStrip.show(l), { once: true }); } catch {}
// test hook for screenshots: comix.test.updateNow = true checks right after start
if (Services.prefs.getBoolPref("comix.test.updateNow", false)) {
  window.addEventListener("load", () => setTimeout(() => ComixUpdateStrip.mod.check(), 2000), { once: true });
}
