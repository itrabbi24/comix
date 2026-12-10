/* about:comix logic — runs with chrome privileges (IS_SECURE_CHROME_UI).
 * Developed by rotexit (rotexit.com) */
"use strict";

// Diagnostics: only printed when browser.dom.window.dump.enabled is true.
dump(`[comix] settings.js loaded; Services=${typeof Services}\n`);

const $ = id => document.getElementById(id);

function browserWindows() {
  return [...Services.wm.getEnumerator("navigator:browser")].filter(w => !w.closed && w.gBrowser);
}

function isSleeping(tab) {
  return !tab.linkedPanel || tab.hasAttribute("pending");
}

function formatBytes(b) {
  if (!b) return "–";
  const mb = b / (1024 * 1024);
  return mb >= 1024 ? (mb / 1024).toFixed(2) + " GB" : Math.round(mb) + " MB";
}

async function refreshMemory() {
  try {
    const info = await ChromeUtils.requestProcInfo();
    let total = info.memory || 0;
    for (const child of info.children) total += child.memory || 0;
    $("mem-total").textContent = formatBytes(total);
    $("procs").textContent = String(1 + info.children.length);
  } catch (e) {
    console.error("Comix memory:", e);
  }
  let open = 0, sleeping = 0;
  for (const w of browserWindows()) {
    for (const tab of w.gBrowser.tabs) {
      open++;
      if (isSleeping(tab)) sleeping++;
    }
  }
  $("tabs-open").textContent = String(open);
  $("tabs-sleeping").textContent = String(sleeping);
}

$("sleep-now").addEventListener("click", async () => {
  let n = 0;
  for (const w of browserWindows()) {
    for (const tab of [...w.gBrowser.tabs]) {
      if (tab.selected || tab.pinned || tab.soundPlaying || tab.hasAttribute("sharing") || isSleeping(tab)) continue;
      try { if (w.gBrowser.discardBrowser(tab) !== false) n++; } catch (e) { console.error(e); }
    }
  }
  $("sleep-result").textContent = n ? `${n} tab${n === 1 ? "" : "s"} put to sleep.` : "No background tabs to put to sleep.";
  setTimeout(refreshMemory, 1500);
});

// Simple boolean prefs: <input type=checkbox data-pref="...">
for (const el of document.querySelectorAll("input[data-pref]")) {
  const pref = el.dataset.pref;
  el.checked = Services.prefs.getBoolPref(pref, false);
  el.addEventListener("change", () => Services.prefs.setBoolPref(pref, el.checked));
}
// Integer prefs: <select data-pref-int="...">
for (const el of document.querySelectorAll("select[data-pref-int]")) {
  const pref = el.dataset.prefInt;
  const cur = String(Services.prefs.getIntPref(pref, parseInt(el.options[0].value, 10)));
  if (![...el.options].some(o => o.value === cur)) el.add(new Option(`${cur} ${el.dataset.unit || "minutes"}`, cur));
  el.value = cur;
  el.addEventListener("change", () => Services.prefs.setIntPref(pref, parseInt(el.value, 10)));
}

// Compact mode = browser.uidensity 1 (also makes the option visible in Customize)
const compact = $("compact");
compact.checked = Services.prefs.getIntPref("browser.uidensity", 0) === 1;
compact.addEventListener("change", () => {
  Services.prefs.setBoolPref("browser.compactmode.show", true);
  Services.prefs.setIntPref("browser.uidensity", compact.checked ? 1 : 0);
});

// Strict tracking protection
const strict = $("strict");
strict.checked = Services.prefs.getStringPref("browser.contentblocking.category", "standard") === "strict";
strict.addEventListener("change", () => {
  Services.prefs.setStringPref("browser.contentblocking.category", strict.checked ? "strict" : "standard");
});

// Data Saver: a bundle of prefs. Turning it off restores Firefox defaults.
const DATA_SAVER = {
  bool: {
    "network.prefetch-next": false,
    "network.dns.disablePrefetch": true,
    "network.predictor.enabled": false,
    "browser.urlbar.speculativeConnect.enabled": false,
    "browser.places.speculativeConnect.enabled": false,
  },
  int: {
    "media.autoplay.default": 5, // block audio and video autoplay
    "network.http.speculative-parallel-limit": 0,
  },
  str: {
    "image.animation_mode": "once",
  },
};
function setDataSaver(on) {
  Services.prefs.setBoolPref("comix.datasaver.enabled", on);
  for (const [k, v] of Object.entries(DATA_SAVER.bool)) on ? Services.prefs.setBoolPref(k, v) : Services.prefs.clearUserPref(k);
  for (const [k, v] of Object.entries(DATA_SAVER.int)) on ? Services.prefs.setIntPref(k, v) : Services.prefs.clearUserPref(k);
  for (const [k, v] of Object.entries(DATA_SAVER.str)) on ? Services.prefs.setStringPref(k, v) : Services.prefs.clearUserPref(k);
}
const ds = $("datasaver");
ds.checked = Services.prefs.getBoolPref("comix.datasaver.enabled", false);
ds.addEventListener("change", () => setDataSaver(ds.checked));

// Ad Blocker
const { ComixAdBlock } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixAdBlock.sys.mjs");
ComixAdBlock.init();
function refreshAds() {
  $("ads-session").textContent = ComixAdBlock.sessionBlocked.toLocaleString();
  $("ads-total").textContent = ComixAdBlock.totalBlocked.toLocaleString();
}
function renderAllow() {
  const list = $("allow-list");
  list.textContent = "";
  const sites = Services.prefs.getStringPref("comix.adblock.allowlist", "").split(",").filter(Boolean);
  if (!sites.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No sites yet.";
    list.append(li);
  }
  for (const site of sites) {
    const li = document.createElement("li");
    li.append(site);
    const rm = document.createElement("button");
    rm.textContent = "Remove";
    rm.addEventListener("click", () => ComixAdBlock.setAllowed(site, false));
    li.append(rm);
    list.append(li);
  }
}
$("allow-form").addEventListener("submit", e => {
  e.preventDefault();
  let v = $("allow-input").value.trim();
  if (!v) return;
  try { v = new URL(v.includes("://") ? v : "https://" + v).hostname; } catch { return; }
  ComixAdBlock.setAllowed(v, true);
  $("allow-input").value = "";
});
Services.prefs.addObserver("comix.adblock.allowlist", renderAllow);
window.addEventListener("unload", () => Services.prefs.removeObserver("comix.adblock.allowlist", renderAllow));
renderAllow();
refreshAds();
setInterval(refreshAds, 3000);

// Theme picker (built-in Comix themes)
const THEME_ORDER = ["aurora", "midnight", "ocean", "forest", "graphite", "ember", "daylight", "cloud", "mint", "sky", "rose", "sunset"];
async function renderThemes() {
  const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
  await ChromeUtils.importESModule("resource:///modules/BuiltInThemes.sys.mjs").BuiltInThemes.ensureBuiltInThemes();
  const all = await AddonManager.getAddonsByTypes(["theme"]);
  const box = $("themes");
  box.textContent = "";
  /* v1.7.6 first version (one "Clean" button that only followed Windows) — kept for reference:
  // v1.7.6: "Clean" = the system default theme, neutral and follows light/dark
  const clean = all.find(t => t.id === "default-theme@mozilla.org");
  if (clean) {
    const b = document.createElement("button");
    b.className = "theme" + (clean.isActive ? " on" : "");
    b.title = "Neutral greys, follows your system light or dark mode";
    const img = document.createElement("img");
    img.src = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72"><rect width="60" height="72" fill="#E4E7EB"/><rect x="60" width="60" height="72" fill="#1C1D20"/><rect x="8" y="10" width="44" height="10" rx="5" fill="#fff"/><rect x="68" y="10" width="44" height="10" rx="5" fill="#36383D"/><rect x="8" y="26" width="104" height="38" rx="6" fill="#fff" opacity=".9"/><circle cx="20" cy="38" r="4" fill="#6D5BFF"/></svg>');
    img.alt = "";
    const label = document.createElement("span");
    label.textContent = "Clean";
    b.append(img, label);
    b.addEventListener("click", async () => { await clean.enable(); renderThemes(); });
    box.append(b);
  }
  */
  // v1.7.6: Clean comes in Light / Dark / Auto (user: "it shows dark but I picked a light theme").
  // Light/Dark force the whole browser with ui.systemUsesDarkTheme (like Chrome's Appearance setting);
  // Auto clears it and follows Windows. Picking any coloured theme also clears it.
  const clean = all.find(t => t.id === "default-theme@mozilla.org");
  const FORCE = "ui.systemUsesDarkTheme";
  const forced = Services.prefs.prefHasUserValue(FORCE) ? Services.prefs.getIntPref(FORCE) : -1;
  const svg = (l, r) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72"><rect width="60" height="72" fill="${l[0]}"/><rect x="60" width="60" height="72" fill="${r[0]}"/><rect x="8" y="10" width="104" height="10" rx="5" fill="${l[1]}"/><rect x="8" y="26" width="104" height="38" rx="6" fill="${l[1]}"/><rect x="60" y="10" width="52" height="10" fill="${r[1]}"/><rect x="60" y="26" width="52" height="38" fill="${r[1]}"/><circle cx="20" cy="38" r="4" fill="#6D5BFF"/></svg>`);
  const LIGHT = ["#E4E7EB", "#FFFFFF"], DARK = ["#1C1D20", "#2B2C30"];
  if (clean) {
    for (const [mode, name, tip, pic] of [
      [0, "Clean Light", "Neutral light greys and white, always light", svg(LIGHT, LIGHT)],
      [1, "Clean Dark", "Neutral dark greys, always dark", svg(DARK, DARK)],
      [-1, "Clean Auto", "Light or dark, following your Windows setting", svg(LIGHT, DARK)],
    ]) {
      const b = document.createElement("button");
      b.className = "theme" + (clean.isActive && forced === mode ? " on" : "");
      b.title = tip;
      const img = document.createElement("img");
      img.src = pic; img.alt = "";
      const label = document.createElement("span");
      label.textContent = name;
      b.append(img, label);
      b.addEventListener("click", async () => {
        if (mode < 0) Services.prefs.clearUserPref(FORCE); else Services.prefs.setIntPref(FORCE, mode);
        await clean.enable(); renderThemes();
      });
      box.append(b);
    }
  }
  for (const id of THEME_ORDER) {
    const a = all.find(t => t.id === `comix-${id}@rotexit.com`);
    if (!a) continue;
    const b = document.createElement("button");
    b.className = "theme" + (a.isActive ? " on" : "");
    b.title = a.description || a.name;
    const img = document.createElement("img");
    img.src = `resource://builtin-themes/comix-${id}/preview.svg`;
    img.alt = "";
    const label = document.createElement("span");
    label.textContent = a.name.replace(/^Comix /, "");
    b.append(img, label);
    b.addEventListener("click", async () => { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); await a.enable(); renderThemes(); });
    box.append(b);
  }
}
renderThemes().catch(console.error);

// Profiles (Gecko's selectable profiles)
const { SelectableProfileService: Profiles } = ChromeUtils.importESModule("resource:///modules/profiles/SelectableProfileService.sys.mjs");
/* v1.7: the old simple list (no names, no rename/delete) is kept below, commented out.
async function renderProfiles() {
  const box = $("profiles");
  box.textContent = "";
  let list = [];
  try { list = await Profiles.getAllProfiles(); } catch (e) { console.error(e); }
  const current = Profiles.currentProfile;
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Only this profile so far.";
    box.append(li);
  }
  for (const p of list) {
    const li = document.createElement("li");
    const img = document.createElement("img");
    img.alt = "";
    p.getAvatarURL(32).then(u => { img.src = u; }).catch(() => {});
    const name = document.createElement("span");
    name.textContent = p.name + (current && p.id === current.id ? "  (this window)" : "");
    li.append(img, name);
    if (!current || p.id !== current.id) {
      const open = document.createElement("button");
      open.textContent = "Open";
      open.addEventListener("click", () => Profiles.launchInstance(p));
      li.append(open);
    }
    box.append(li);
  }
}
$("profile-new").addEventListener("click", async () => {
  await Profiles.createNewProfile();
  setTimeout(renderProfiles, 1500);
});
renderProfiles();
*/
// v1.7 Comix profile manager: named profiles (e.g. "Office", "Personal"), each with
// its own Gmail login, history and passwords; open, rename, delete; quick presets.
const COLORS = ["#6D5BFF", "#C447E0", "#FF8A3D", "#1FAD7A", "#2F8CFF", "#E0476B", "#8A55FF", "#00A3B4"];
const colorOf = name => { let h = 0; for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
async function renderProfiles() {
  const box = $("profiles");
  box.textContent = "";
  let list = [];
  try { list = await Profiles.getAllProfiles(); } catch (e) { console.error(e); }
  const current = Profiles.currentProfile;
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "You are using one profile. Add one for each account you want to keep apart — for example Office and Personal.";
    box.append(li);
  }
  for (const p of list) {
    const isCur = !!current && p.id === current.id;
    const li = document.createElement("li");
    li.className = "profile" + (isCur ? " current" : "");
    const av = document.createElement("span");
    av.className = "avatar";
    av.textContent = (p.name.trim()[0] || "P").toUpperCase();
    av.style.background = colorOf(p.name);
    const info = document.createElement("div");
    info.className = "pinfo";
    const nm = document.createElement("b");
    nm.textContent = p.name;
    const sub = document.createElement("small");
    sub.textContent = isCur ? "This window" : "Opens in its own window";
    info.append(nm, sub);
    li.append(av, info);
    const btn = (label, fn, cls = "") => { const b = document.createElement("button"); b.textContent = label; if (cls) b.className = cls; b.addEventListener("click", fn); li.append(b); };
    if (!isCur) btn("Open", () => Profiles.launchInstance(p), "primary");
    btn("Rename", async () => {
      const name = prompt("New name for this profile:", p.name);
      if (name && name.trim()) { await p.setNameAsync(name.trim()); renderProfiles(); }
    });
    if (!isCur) btn("Delete", async () => {
      if (!confirm(`Delete the profile "${p.name}"? Its history, logins and settings are removed from this computer. This can't be undone.`)) return;
      try { await Profiles.deleteProfile(p); }
      catch (e) { alert("Close that profile's window first, then try again."); }
      renderProfiles();
    }, "danger");
    box.append(li);
  }
}
async function addProfile(name) {
  name = (name || "").trim();
  if (!name) { $("profile-name").focus(); return; }
  $("profile-new").disabled = true;
  try {
    const p = await Profiles.createNewProfile(false);
    await p.setNameAsync(name);
    $("profile-name").value = "";
    await renderProfiles();
    if (confirm(`Profile "${name}" is ready. Open it now? Sign in to that account's Gmail there.`)) Profiles.launchInstance(p);
  } catch (e) { console.error(e); alert("Couldn't create the profile: " + e.message); }
  $("profile-new").disabled = false;
}
$("profile-new").addEventListener("click", () => addProfile($("profile-name").value));
$("profile-name").addEventListener("keydown", e => { if (e.key === "Enter") addProfile(e.target.value); });
for (const b of document.querySelectorAll("[data-profile-preset]")) b.addEventListener("click", () => addProfile(b.dataset.profilePreset));
renderProfiles();
if (location.hash === "#profiles-add") setTimeout(() => $("profile-name").focus(), 300);

// Privacy Report: last 7 days from the tracking database
const comixMod = n => ChromeUtils.importESModule(`chrome://browser/content/comix/${n}.sys.mjs`)[n];
async function renderPrivacy() {
  try {
    const db = Cc["@mozilla.org/tracking-db-service;1"].getService(Ci.nsITrackingDBService);
    const to = Date.now(), from = to - 7 * 24 * 3600 * 1000;
    const rows = await db.getEventsByDateRange(from, to);
    const sum = { tracker: 0, cookie: 0, finger: 0 };
    for (const r of rows) {
      const type = r.getResultByName("type"), count = r.getResultByName("count");
      if (type === Ci.nsITrackingDBService.TRACKERS_ID || type === Ci.nsITrackingDBService.SOCIAL_ID) sum.tracker += count;
      else if (type === Ci.nsITrackingDBService.TRACKING_COOKIES_ID) sum.cookie += count;
      else sum.finger += count; // fingerprinters, cryptominers, suspicious fingerprinters
    }
    $("pr-trackers").textContent = sum.tracker.toLocaleString();
    $("pr-cookies").textContent = sum.cookie.toLocaleString();
    $("pr-finger").textContent = sum.finger.toLocaleString();
  } catch (e) { console.error("Comix privacy report:", e); }
  const ads = ComixAdBlock.totalBlocked;
  $("pr-ads").textContent = ads.toLocaleString();
  // rough estimate: an ad request is ~40 KB on average
  const mb = (ads * 40) / 1024;
  $("pr-saved").textContent = ads ? `Blocking ads saved you about ${mb >= 1024 ? (mb / 1024).toFixed(1) + " GB" : Math.round(mb) + " MB"} of data (estimate).` : "";
}
renderPrivacy();

// Focus Mode
const ComixFocus = comixMod("ComixFocus");
ComixFocus.init();
function paintFocus() {
  $("focus-state").textContent = ComixFocus.active
    ? `Focus Mode is on: ${ComixFocus.minutesLeft} min left. Blocked: ${ComixFocus.sites.join(", ")}`
    : "Pause distracting sites for a while.";
  $("focus-stop").hidden = !ComixFocus.active;
}
for (const b of document.querySelectorAll("[data-focus]")) b.addEventListener("click", () => { ComixFocus.start(parseInt(b.dataset.focus, 10)); paintFocus(); });
$("focus-stop").addEventListener("click", () => { ComixFocus.stop(); paintFocus(); });
paintFocus();
setInterval(paintFocus, 10000);

// Dark pages exceptions
const darkEx = $("dark-except");
darkEx.value = Services.prefs.getStringPref("comix.dark.exceptions", "").split(",").join(", ");
darkEx.addEventListener("change", () => {
  const list = darkEx.value.split(/[\s,]+/).map(s => s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "")).filter(Boolean);
  Services.prefs.setStringPref("comix.dark.exceptions", [...new Set(list)].join(","));
});

// Developer switches
const devChrome = $("dev-chrome");
devChrome.checked = Services.prefs.getBoolPref("devtools.chrome.enabled", false) && Services.prefs.getBoolPref("devtools.debugger.remote-enabled", false);
devChrome.addEventListener("change", () => {
  Services.prefs.setBoolPref("devtools.chrome.enabled", devChrome.checked);
  Services.prefs.setBoolPref("devtools.debugger.remote-enabled", devChrome.checked);
});
const devDark = $("dev-dark");
devDark.checked = Services.prefs.getStringPref("devtools.theme", "auto") === "dark";
devDark.addEventListener("change", () => Services.prefs.setStringPref("devtools.theme", devDark.checked ? "dark" : "auto"));

// Updates
$("update-check").addEventListener("click", async () => {
  $("update-result").textContent = "Checking…";
  const r = await comixMod("ComixUpdate").check();
  $("update-result").textContent = r.available ? `Comix ${r.version} is available — see the bar at the top.`
    : r.error ? "Couldn't reach rotexit.com right now." : "You have the latest Comix.";
});

// Language (v1.5.1): English or Bangla. The Bangla pack ships in
// <install>/distribution/extensions and is installed on first run.
function paintLang() {
  const cur = Services.locale.requestedLocales[0] || "en-US";
  const have = Services.locale.availableLocales;
  for (const b of document.querySelectorAll("[data-lang]")) {
    const on = cur.startsWith(b.dataset.lang.slice(0, 2));
    b.classList.toggle("primary", on);
    b.disabled = !have.some(l => l.startsWith(b.dataset.lang.slice(0, 2)));
  }
  if (!have.some(l => l.startsWith("bn"))) $("lang-state").textContent = "The Bangla language pack is not installed in this profile.";
}
for (const b of document.querySelectorAll("[data-lang]")) b.addEventListener("click", () => {
  Services.locale.requestedLocales = [b.dataset.lang];
  $("lang-state").textContent = b.dataset.lang === "bn" ? "Comix আবার চালু করলে বাংলা দেখাবে।" : "English will show after Comix restarts.";
  $("lang-restart").hidden = false;
  paintLang();
});
$("lang-restart").addEventListener("click", () => Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit | Ci.nsIAppStartup.eRestart));
paintLang();

// Secure DNS (roadmap 50): DNS over HTTPS with fallback (network.trr.mode 2)
const DNS = {
  cloudflare: "https://cloudflare-dns.com/dns-query",
  quad9: "https://dns.quad9.net/dns-query",
  adguard: "https://dns.adguard-dns.com/dns-query",
};
{
  const sel = $("dns");
  const mode = Services.prefs.getIntPref("network.trr.mode", 0);
  const uri = Services.prefs.getStringPref("network.trr.uri", "");
  sel.value = mode === 2 || mode === 3 ? (Object.keys(DNS).find(k => DNS[k] === uri) || "cloudflare") : "off";
  sel.addEventListener("change", () => {
    if (sel.value === "off") {
      Services.prefs.setIntPref("network.trr.mode", 5); // 5 = off by choice
    } else {
      Services.prefs.setStringPref("network.trr.uri", DNS[sel.value]);
      Services.prefs.setStringPref("network.trr.custom_uri", DNS[sel.value]);
      Services.prefs.setIntPref("network.trr.mode", 2);
    }
  });
}

// Light Profiles (roadmap 27): Gecko containers (contextual identities)
const { ContextualIdentityService } = ChromeUtils.importESModule("moz-src:///toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs") /* v1.7: was resource://gre/modules/… (moved in Fx161, it broke the rest of settings.js) */;
const CT_COLORS = ["blue", "turquoise", "green", "yellow", "orange", "red", "pink", "purple"];
function paintContainers() {
  const ul = $("containers");
  ul.textContent = "";
  for (const id of ContextualIdentityService.getPublicIdentities()) {
    const name = ContextualIdentityService.getUserContextLabel(id.userContextId);
    const li = document.createElement("li");
    const dot = document.createElement("span");
    dot.className = "ct-dot";
    dot.style.background = `var(--ct-${id.color}, ${id.color})`;
    const label = document.createElement("strong");
    label.textContent = name;
    const open = document.createElement("button");
    open.textContent = "New tab";
    open.addEventListener("click", () => {
      const win = Services.wm.getMostRecentWindow("navigator:browser");
      win.gBrowser.selectedTab = win.gBrowser.addTab("about:newtab", {
        userContextId: id.userContextId, triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
    });
    const del = document.createElement("button");
    del.textContent = "Remove";
    del.addEventListener("click", () => { ContextualIdentityService.remove(id.userContextId); paintContainers(); });
    li.append(dot, label, open, del);
    ul.append(li);
  }
}
$("ct-form").addEventListener("submit", e => {
  e.preventDefault();
  const name = $("ct-name").value.trim().slice(0, 30);
  if (!name) return;
  const n = ContextualIdentityService.getPublicIdentities().length;
  ContextualIdentityService.create(name, "fingerprint", CT_COLORS[n % CT_COLORS.length]);
  $("ct-name").value = "";
  paintContainers();
});
paintContainers();

// Backup & restore (roadmap 43): bookmarks + comix.* prefs + theme in one JSON file
const BACKUP_PREFS = /^(comix\.|extensions\.activeThemeID$|browser\.startup\.homepage$|privacy\.globalprivacycontrol\.enabled$|network\.trr\.(mode|uri|custom_uri)$|sidebar\.verticalTabs$)/;
// v1.6: data counters are per computer, not restored
const BACKUP_SKIP = /^comix\.(update\.lastCheck|focus\.until|adblock\.blockedTotal|data\.(bytes|sites|month|warned))$/;
async function pickFile(save) {
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(window.browsingContext, save ? "Save Comix backup" : "Restore Comix backup", save ? Ci.nsIFilePicker.modeSave : Ci.nsIFilePicker.modeOpen);
  fp.appendFilter("Comix backup", "*.comixbackup;*.json");
  if (save) fp.defaultString = `Comix-backup-${new Date().toISOString().slice(0, 10)}.comixbackup`;
  const r = await new Promise(res => fp.open(res));
  return r === Ci.nsIFilePicker.returnCancel ? null : fp.file.path;
}
$("backup-save").addEventListener("click", async () => {
  const path = await pickFile(true);
  if (!path) return;
  try {
    const { PlacesBackups } = ChromeUtils.importESModule("resource://gre/modules/PlacesBackups.sys.mjs");
    const [bookmarks, count] = await PlacesBackups.getBookmarksTree();
    const prefs = {};
    for (const name of Services.prefs.getChildList("")) {
      if (!BACKUP_PREFS.test(name) || BACKUP_SKIP.test(name) || !Services.prefs.prefHasUserValue(name)) continue;
      const t = Services.prefs.getPrefType(name);
      prefs[name] = t === Services.prefs.PREF_BOOL ? { b: Services.prefs.getBoolPref(name) }
        : t === Services.prefs.PREF_INT ? { i: Services.prefs.getIntPref(name) } : { s: Services.prefs.getStringPref(name) };
    }
    const data = { format: "comix-backup", version: 1, created: new Date().toISOString(),
      comix: Services.prefs.getStringPref("comix.version", ""), prefs, bookmarks };
    await IOUtils.writeUTF8(path, JSON.stringify(data));
    $("backup-result").textContent = `Saved ${count} bookmarks and ${Object.keys(prefs).length} settings to ${PathUtils.filename(path)}.`;
    Services.prefs.setStringPref("comix.backup.last", new Date().toISOString());
    showLastBackup();
  } catch (e) {
    console.error("Comix backup:", e);
    $("backup-result").textContent = "Couldn't save the backup: " + e.message;
  }
});
$("backup-load").addEventListener("click", async () => {
  const path = await pickFile(false);
  if (!path) return;
  try {
    const data = JSON.parse(await IOUtils.readUTF8(path));
    if (data?.format !== "comix-backup") throw new Error("this is not a Comix backup file");
    let n = 0;
    for (const [name, v] of Object.entries(data.prefs || {})) {
      if (!BACKUP_PREFS.test(name)) continue; // only Comix-owned settings are restored
      if ("b" in v) Services.prefs.setBoolPref(name, !!v.b);
      else if ("i" in v) Services.prefs.setIntPref(name, v.i | 0);
      else if ("s" in v) Services.prefs.setStringPref(name, String(v.s));
      n++;
    }
    let bm = 0;
    if (data.bookmarks) {
      const tmp = PathUtils.join(PathUtils.tempDir, "comix-restore-bookmarks.json");
      await IOUtils.writeUTF8(tmp, JSON.stringify(data.bookmarks));
      const { BookmarkJSONUtils } = ChromeUtils.importESModule("resource://gre/modules/BookmarkJSONUtils.sys.mjs");
      bm = await BookmarkJSONUtils.importFromFile(tmp, { replace: $("backup-replace").checked });
      await IOUtils.remove(tmp, { ignoreAbsent: true });
    }
    const theme = data.prefs?.["extensions.activeThemeID"]?.s;
    if (theme) {
      const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
      (await AddonManager.getAddonByID(theme))?.enable();
    }
    $("backup-result").textContent = `Restored ${bm} bookmarks and ${n} settings. Some changes show after a restart.`;
  } catch (e) {
    console.error("Comix restore:", e);
    $("backup-result").textContent = "Couldn't restore: " + e.message;
  }
});

/* ---------- Filter lists (roadmap 51) ---------- */
function paintLists() {
  const n = Services.prefs.getIntPref("comix.adblock.listCount", 0);
  if (Services.prefs.getBoolPref("comix.adblock.lists", false) && n) {
    $("lists-note").textContent = `${n.toLocaleString()} extra ad and tracker domains are blocked. Updated once a week.`;
  }
}
Services.prefs.addObserver("comix.adblock.listCount", paintLists);
addEventListener("unload", () => Services.prefs.removeObserver("comix.adblock.listCount", paintLists));
paintLists();

/* ---------- Custom shortcuts (roadmap 52) ---------- */
const KEY_NAMES = { commandBar: "Command Bar", readLater: "Save page for later", note: "Note for this site", lock: "Lock Comix",
  tools: "Dev Tools page", annotate: "Screenshot and draw", focus: "Focus Mode (25 min)", downloads: "Downloads" };
const KEY_DEFAULTS = { commandBar: "Ctrl+K", readLater: "Alt+Shift+R", note: "Alt+Shift+N", lock: "Ctrl+Alt+L", tools: "", annotate: "", focus: "", downloads: "" };
function readKeys() { try { return { ...KEY_DEFAULTS, ...JSON.parse(Services.prefs.getStringPref("comix.keys", "{}")) }; } catch { return { ...KEY_DEFAULTS }; } }
function comboOf(e) {
  if (["Control", "Alt", "Shift", "Meta", "OS"].includes(e.key)) return "";
  const k = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5)
    : /^F\d+$/.test(e.code) ? e.code : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Meta", k].filter(Boolean).join("+");
}
function paintKeys() {
  const keys = readKeys();
  $("key-list").replaceChildren(...Object.keys(KEY_NAMES).map(a => {
    const row = document.createElement("label");
    row.className = "field-row";
    const name = document.createElement("span");
    name.textContent = KEY_NAMES[a];
    const box = document.createElement("input");
    box.className = "key-box";
    box.readOnly = true;
    box.value = keys[a] || "";
    box.placeholder = "None";
    box.addEventListener("keydown", e => {
      if (e.key === "Tab") return;
      e.preventDefault();
      const all = readKeys();
      if (e.key === "Backspace" || e.key === "Delete") all[a] = "";
      else {
        const c = comboOf(e);
        if (!c) return;
        if (!/^(Ctrl|Alt|Meta)\+|^F\d+$/.test(c)) { $("keys-status").textContent = "Use Ctrl or Alt with a key (or an F key)."; return; }
        const clash = Object.keys(all).find(x => x !== a && all[x] === c);
        if (clash) { $("keys-status").textContent = `${c} is already used for ${KEY_NAMES[clash]}.`; return; }
        all[a] = c;
      }
      Services.prefs.setStringPref("comix.keys", JSON.stringify(all));
      $("keys-status").textContent = "Saved.";
      paintKeys();
    });
    row.append(name, box);
    return row;
  }));
}
$("keys-reset").addEventListener("click", () => { Services.prefs.clearUserPref("comix.keys"); $("keys-status").textContent = "Back to the default shortcuts."; paintKeys(); });
paintKeys();

/* ---------- Browser lock (roadmap 74) ---------- */
const ComixLock = comixMod("ComixLock");
function paintLock(msg = "") {
  const on = ComixLock.enabled;
  $("lock-old").hidden = !on;
  $("lock-off").hidden = $("lock-now").hidden = !on;
  $("lock-idle-row").hidden = !on; // v1.7.7
  $("lock-idle").value = String(Services.prefs.getIntPref("comix.lock.idleMinutes", 0));
  $("lock-set").textContent = on ? "Change PIN" : "Turn on lock";
  $("lock-new").required = !on;
  $("lock-status").textContent = msg || (on ? "Lock is on." : "Lock is off.");
}
$("lock-form").addEventListener("submit", async e => {
  e.preventDefault();
  const pin = $("lock-new").value;
  if (pin.length < 4) return paintLock("Use at least 4 characters.");
  if (ComixLock.enabled && !(await ComixLock.check($("lock-old").value)).ok) return paintLock("The current PIN is wrong.");
  await ComixLock.setPin(pin);
  $("lock-form").reset();
  paintLock("Saved. Comix will ask for it next time it opens.");
});
$("lock-off").addEventListener("click", async () => {
  if (!(await ComixLock.remove($("lock-old").value))) return paintLock("Type your current PIN first.");
  $("lock-form").reset();
  paintLock("Lock is off.");
});
$("lock-now").addEventListener("click", () => ComixLock.lockNow());
$("lock-idle").addEventListener("change", e => Services.prefs.setIntPref("comix.lock.idleMinutes", Number(e.target.value))); // v1.7.7
paintLock();

/* ---------- Site permissions (roadmap 30) ---------- */
const PERM_NAMES = { camera: "Camera", microphone: "Microphone", geo: "Location", "desktop-notification": "Notifications",
  screen: "Screen sharing", popup: "Pop-ups", "autoplay-media": "Autoplay", xr: "VR", "persistent-storage": "Storage",
  "open-protocol-handler": "Open apps", install: "Install add-ons", "midi-sysex": "MIDI", "storage-access": "Cross-site cookies" };
function paintPerms() {
  const ul = $("perm-list");
  const f = $("perm-filter").value;
  ul.textContent = "";
  const list = Services.perms.all.filter(p => PERM_NAMES[p.type] && (!f || p.type === f) &&
    /^https?:/.test(p.principal.origin) && (p.capability === 1 || p.capability === 2))
    .sort((a, b) => a.principal.origin.localeCompare(b.principal.origin));
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No sites have special permissions.";
    ul.append(li);
    return;
  }
  for (const p of list) {
    const li = document.createElement("li");
    const site = document.createElement("span");
    site.className = "rule-text";
    site.textContent = p.principal.origin.replace(/^https?:\/\//, "");
    const what = document.createElement("span");
    what.textContent = PERM_NAMES[p.type];
    const sel = document.createElement("select");
    for (const [v, l] of [[1, "Allow"], [2, "Block"]]) sel.append(new Option(l, v, false, p.capability === v));
    sel.addEventListener("change", () => {
      Services.perms.addFromPrincipal(p.principal, p.type, Number(sel.value), Ci.nsIPermissionManager.EXPIRE_NEVER);
    });
    const del = document.createElement("button");
    del.textContent = "Remove";
    del.addEventListener("click", () => { Services.perms.removePermission(p); paintPerms(); });
    li.append(site, what, sel, del);
    ul.append(li);
  }
}
$("perm-filter").addEventListener("change", paintPerms);
paintPerms();

/* ---------- Dead bookmark check (roadmap 78) ---------- */
$("bm-check").addEventListener("click", async () => {
  const btn = $("bm-check");
  btn.disabled = true;
  const ul = $("bm-list");
  ul.textContent = "";
  try {
    const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
    const marks = [];
    const db = await PlacesUtils.promiseDBConnection();
    const rows = await db.execute(`SELECT b.guid, b.title, h.url FROM moz_bookmarks b JOIN moz_places h ON h.id = b.fk
      WHERE b.type = 1 AND (h.url LIKE 'http://%' OR h.url LIKE 'https://%')`);
    for (const r of rows) marks.push({ guid: r.getResultByName("guid"), title: r.getResultByName("title"), url: r.getResultByName("url") });
    let done = 0, dead = 0;
    $("bm-status").textContent = `Checking ${marks.length} bookmarks…`;
    const check = async m => {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 10000);
      let bad = "";
      try {
        let res = await fetch(m.url, { method: "HEAD", signal: ctl.signal, redirect: "follow", credentials: "omit", cache: "no-store" });
        if (res.status === 405 || res.status === 403) res = await fetch(m.url, { signal: ctl.signal, redirect: "follow", credentials: "omit", cache: "no-store" });
        if (res.status === 404 || res.status === 410) bad = `Not found (${res.status})`;
        else if (res.status >= 500) bad = `Server error (${res.status})`;
      } catch (e) {
        bad = e.name === "AbortError" ? "Too slow — no answer in 10 s" : "Site can't be reached";
      } finally { clearTimeout(t); }
      done++;
      $("bm-status").textContent = `Checked ${done} of ${marks.length}…`;
      if (!bad) return;
      dead++;
      const li = document.createElement("li");
      const tx = document.createElement("span");
      tx.className = "rule-text";
      tx.textContent = `${m.title || m.url} — ${bad}`;
      tx.title = m.url;
      const open = document.createElement("a");
      open.href = m.url;
      open.target = "_blank";
      open.textContent = "Open";
      const del = document.createElement("button");
      del.textContent = "Remove";
      del.addEventListener("click", async () => { await PlacesUtils.bookmarks.remove(m.guid); li.remove(); });
      li.append(tx, open, del);
      ul.append(li);
    };
    // 6 at a time, so the network isn't flooded
    const queue = [...marks];
    await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await check(queue.shift()); }));
    $("bm-status").textContent = dead ? `${dead} of ${marks.length} bookmarks look broken.` : `All ${marks.length} bookmarks work.`;
  } catch (e) {
    console.error("Comix bookmark check:", e);
    $("bm-status").textContent = "Couldn't check: " + e.message;
  } finally {
    btn.disabled = false;
  }
});

/* ---------- Data use (roadmap 26/44) ---------- */
const ComixNet = comixMod("ComixNet");
function gb(b) {
  if (!b) return "0 MB";
  const mb = b / 1048576;
  return mb >= 1024 ? (mb / 1024).toFixed(2) + " GB" : mb >= 10 ? Math.round(mb) + " MB" : mb.toFixed(1) + " MB";
}
function paintData() {
  const u = ComixNet.usage;
  const limit = Services.prefs.getIntPref("comix.data.limitGB", 0);
  $("data-month").textContent = gb(u.bytes);
  $("data-left").textContent = limit ? gb(Math.max(0, limit * 1073741824 - u.bytes)) : "No limit";
  $("data-limit").value = String(limit);
  const ul = $("data-sites");
  ul.textContent = "";
  const top = Object.entries(u.sites).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (!top.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Nothing yet this month.";
    ul.append(li);
  }
  for (const [site, bytes] of top) {
    const li = document.createElement("li");
    const a = document.createElement("span");
    a.textContent = site;
    const b = document.createElement("strong");
    b.textContent = gb(bytes);
    li.append(a, b);
    ul.append(li);
  }
}
$("data-limit").addEventListener("change", e => {
  Services.prefs.setIntPref("comix.data.limitGB", Number(e.target.value) || 0);
  Services.prefs.setIntPref("comix.data.warned", 0);
  paintData();
});
$("data-reset").addEventListener("click", () => { ComixNet.reset(); paintData(); });
paintData();
setInterval(paintData, 5000);

/* ---------- Request rules (roadmap 60) ---------- */
function readRules() {
  try { const r = JSON.parse(Services.prefs.getStringPref("comix.rules", "[]")); return Array.isArray(r) ? r : []; } catch { return []; }
}
function writeRules(list) { Services.prefs.setStringPref("comix.rules", JSON.stringify(list)); paintRules(); }
function paintRules() {
  const ul = $("rule-list");
  ul.textContent = "";
  const list = readRules();
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No rules yet.";
    ul.append(li);
  }
  list.forEach((r, i) => {
    const li = document.createElement("li");
    const t = document.createElement("span");
    t.className = "rule-text";
    t.textContent = r.action === "block" ? `Block ${r.match}`
      : r.action === "redirect" ? `${r.match} → ${r.value}` : `${r.match} + ${r.header}: ${r.value}`;
    const on = document.createElement("input");
    on.type = "checkbox";
    on.checked = !!r.on;
    on.title = "On / off";
    on.addEventListener("change", () => { const l = readRules(); l[i].on = on.checked; writeRules(l); });
    const del = document.createElement("button");
    del.textContent = "Remove";
    del.addEventListener("click", () => { const l = readRules(); l.splice(i, 1); writeRules(l); });
    li.append(t, on, del);
    ul.append(li);
  });
}
function paintRuleForm() {
  const a = $("rule-action").value;
  $("rule-header").hidden = a !== "header";
  $("rule-value").hidden = a === "block";
  $("rule-value").placeholder = a === "redirect" ? "New address (https://…)" : "Header value";
  $("rule-header").required = a === "header";
  $("rule-value").required = a === "redirect";
}
$("rule-action").addEventListener("change", paintRuleForm);
$("rule-form").addEventListener("submit", e => {
  e.preventDefault();
  const action = $("rule-action").value;
  const value = $("rule-value").value.trim();
  if (action === "redirect" && !/^https?:\/\//i.test(value)) { $("rule-value").focus(); return; }
  const l = readRules();
  l.push({ on: true, match: $("rule-match").value.trim(), action, value, header: $("rule-header").value.trim() });
  writeRules(l);
  $("rule-form").reset();
  paintRuleForm();
});
paintRuleForm();
paintRules();

/* ---------- General / Developer mode (v1.6) ---------- */
const ComixMode = comixMod("ComixMode");
function paintMode() {
  const dev = ComixMode.isDev;
  for (const c of document.querySelectorAll(".mode-card")) {
    const on = c.dataset.mode === (ComixMode.chosen ? ComixMode.mode : "developer");
    c.classList.toggle("on", on);
    c.setAttribute("aria-checked", String(on));
  }
  for (const el of document.querySelectorAll(".dev-only")) el.hidden = !dev;
}
for (const c of document.querySelectorAll(".mode-card")) {
  c.addEventListener("click", () => {
    ComixMode.set(c.dataset.mode);
    // the switches above read these prefs once; refresh them
    for (const el of document.querySelectorAll("input[data-pref]")) el.checked = Services.prefs.getBoolPref(el.dataset.pref, false);
    paintMode();
  });
}
paintMode();

$("v-comix").textContent = Services.prefs.getStringPref("comix.version", "dev");
$("v-engine").textContent = "Gecko " + Services.appinfo.platformVersion;

refreshMemory().then(() => {
  dump(`[comix] sleep=${Services.prefs.getBoolPref("comix.tabs.sleep.enabled", false)} ` +
       `guard=${Services.prefs.getBoolPref("comix.ramguard.enabled", false)} ` +
       `version=${Services.prefs.getStringPref("comix.version", "?")} ` +
       `ram=${$("mem-total").textContent} tabs=${$("tabs-open").textContent} ` +
       `adblock=${ComixAdBlock.enabled} adsBlocked=${ComixAdBlock.sessionBlocked}\n`);
});
setInterval(refreshMemory, 3000);

// v1.7: show when the last backup was saved
function showLastBackup() {
  const last = Services.prefs.getStringPref("comix.backup.last", "");
  $("backup-last").textContent = last
    ? "Last backup: " + new Date(last).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "No backup saved yet.";
}
showLastBackup();
