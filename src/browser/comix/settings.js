/* about:comix logic — runs with chrome privileges (IS_SECURE_CHROME_UI).
 * Developed by Rotexit (rotexit.com) */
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
    b.addEventListener("click", async () => { await a.enable(); renderThemes(); });
    box.append(b);
  }
}
renderThemes().catch(console.error);

// Profiles (Gecko's selectable profiles)
const { SelectableProfileService: Profiles } = ChromeUtils.importESModule("resource:///modules/profiles/SelectableProfileService.sys.mjs");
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
