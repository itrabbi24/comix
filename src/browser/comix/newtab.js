/* Comix New Tab logic — runs with chrome privileges (IS_SECURE_CHROME_UI).
 * Developed by rotexit (rotexit.com) */
"use strict";

const $ = id => document.getElementById(id);
const PREF_SHORTCUTS = "comix.newtab.shortcuts";
const DEFAULT_SHORTCUTS = [
  { name: "Google", url: "https://www.google.com/" },
  { name: "YouTube", url: "https://www.youtube.com/" },
  { name: "Facebook", url: "https://www.facebook.com/" },
  { name: "Gmail", url: "https://mail.google.com/" },
  { name: "Wikipedia", url: "https://www.wikipedia.org/" },
  { name: "rotexit", url: "https://rotexit.com/" },
];

function openUrl(url) {
  const win = window.browsingContext?.topChromeWindow;
  if (win?.openTrustedLinkIn) win.openTrustedLinkIn(url, "current");
  else location.href = url;
}

/* Clock + greeting */
function tick() {
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  $("date").textContent = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  const h = now.getHours();
  $("greeting").textContent = h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 21 ? "Good evening" : "Good night";
}
tick();
setInterval(tick, 1000 * 15);

/* Search */
let engine = null;
try {
  // Firefox 161 moved the search service to a module (no Services.search).
  const searchService = Services.search ||
    ChromeUtils.importESModule("moz-src:///toolkit/components/search/SearchService.sys.mjs").SearchService;
  searchService.getDefault().then(e => {
    engine = e;
    $("engine").textContent = e ? e.name : "";
    dump(`[comix] newtab search engine: ${e?.name}\n`);
  }).catch(console.error);
} catch (e) {
  console.error("Comix new tab search:", e);
}

function looksLikeUrl(s) {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^about:/i.test(s)) return true;
  return !/\s/.test(s) && /^[^.\s]+(\.[^.\s]+)+(:\d+)?(\/.*)?$/.test(s);
}
$("search").addEventListener("submit", e => {
  e.preventDefault();
  const q = $("q").value.trim();
  if (!q) return;
  if (looksLikeUrl(q)) return openUrl(/^[a-z][a-z0-9+.-]*:/i.test(q) ? q : "https://" + q);
  if (engine) return openUrl(engine.getSubmission(q).uri.spec);
  openUrl("https://www.google.com/search?q=" + encodeURIComponent(q));
});

/* Shortcuts */
function loadShortcuts() {
  try {
    const list = JSON.parse(Services.prefs.getStringPref(PREF_SHORTCUTS, ""));
    if (Array.isArray(list)) return list;
  } catch {}
  return DEFAULT_SHORTCUTS;
}
function saveShortcuts(list) {
  Services.prefs.setStringPref(PREF_SHORTCUTS, JSON.stringify(list));
}
function renderTiles() {
  const box = $("tiles");
  box.textContent = "";
  const list = loadShortcuts();
  list.forEach((s, i) => {
    const a = document.createElement("a");
    a.className = "tile";
    a.href = s.url;
    a.addEventListener("click", e => {
      if (e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey) return;
      e.preventDefault();
      if (!document.querySelector(".dial.editing")) openUrl(s.url);
    });
    const icon = document.createElement("span");
    icon.className = "icon";
    const letter = (s.name || "?").trim().charAt(0).toUpperCase();
    // Site's own icon first; if it has none, a colored letter (never a grey globe).
    icon.textContent = letter;
    let origin = "";
    try { origin = new URL(s.url).origin; } catch {}
    const img = document.createElement("img");
    img.alt = "";
    img.addEventListener("load", () => { if (img.naturalWidth > 1) { icon.textContent = ""; icon.append(img); } });
    if (origin.startsWith("https:")) img.src = origin + "/favicon.ico";
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = s.name;
    const rm = document.createElement("button");
    rm.className = "remove";
    rm.type = "button";
    rm.title = "Remove";
    rm.textContent = "×";
    rm.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();
      const next = loadShortcuts();
      next.splice(i, 1);
      saveShortcuts(next);
      renderTiles();
    });
    a.append(icon, name, rm);
    box.append(a);
  });
}
renderTiles();

$("edit").addEventListener("click", () => {
  const dial = document.querySelector(".dial");
  const on = dial.classList.toggle("editing");
  $("add").hidden = !on;
  $("edit").textContent = on ? "Done" : "Edit shortcuts";
  if (on) $("add-name").focus();
});
$("add").addEventListener("submit", e => {
  e.preventDefault();
  let url = $("add-url").value.trim();
  if (!url) return;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
  let name = $("add-name").value.trim();
  try { if (!name) name = new URL(url).hostname.replace(/^www\./, ""); } catch { return; }
  const list = loadShortcuts();
  list.push({ name, url });
  saveShortcuts(list);
  $("add-name").value = $("add-url").value = "";
  renderTiles();
});

/* Comix at a glance */
async function refreshPulse() {
  try {
    const { ComixAdBlock } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixAdBlock.sys.mjs");
    $("s-ads").textContent = ComixAdBlock.totalBlocked.toLocaleString();
  } catch {}
  try {
    const info = await ChromeUtils.requestProcInfo();
    let total = info.memory || 0;
    for (const c of info.children) total += c.memory || 0;
    const mb = total / 1048576;
    $("s-ram").textContent = mb >= 1024 ? (mb / 1024).toFixed(1) + " GB" : Math.round(mb) + " MB";
  } catch {}
  let sleeping = 0;
  for (const w of Services.wm.getEnumerator("navigator:browser")) {
    if (!w.gBrowser) continue;
    for (const t of w.gBrowser.tabs) if (!t.linkedPanel || t.hasAttribute("pending")) sleeping++;
  }
  $("s-sleep").textContent = String(sleeping);
}
refreshPulse();
setInterval(refreshPulse, 5000);

$("q").focus();

/* v1.7.7 optional to-do list. Off until the user clicks "To-do list"; tasks live in comix.newtab.todo. */
(() => {
  const ON = "comix.newtab.todo.enabled", DATA = "comix.newtab.todo";
  const box = $("todo"), list = $("todo-list"), input = $("todo-text");
  if (!box) return;
  const load = () => { try { return JSON.parse(Services.prefs.getStringPref(DATA, "[]")); } catch { return []; } };
  const save = items => Services.prefs.setStringPref(DATA, JSON.stringify(items.slice(0, 50)));
  const render = () => {
    const items = load();
    list.replaceChildren(...items.map((it, i) => {
      const li = document.createElement("li");
      li.classList.toggle("done", !!it.done);
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!it.done;
      cb.setAttribute("aria-label", it.t);
      cb.addEventListener("change", () => { const all = load(); if (all[i]) { all[i].done = cb.checked; save(all); render(); } });
      const text = document.createElement("span");
      text.textContent = it.t;
      const del = document.createElement("button");
      del.type = "button";
      del.className = "todo-del";
      del.title = "Remove";
      del.textContent = "×";
      del.addEventListener("click", () => { const all = load(); all.splice(i, 1); save(all); render(); });
      li.append(cb, text, del);
      return li;
    }));
    const left = items.filter(x => !x.done).length;
    $("todo-left").textContent = items.length ? (left ? `${left} left` : "All done") : "Nothing to do yet";
    $("todo-clear").hidden = !items.some(x => x.done);
  };
  const show = on => {
    box.hidden = !on;
    $("todo-toggle").textContent = on ? "Hide to-do" : "To-do list";
    if (on) render();
  };
  $("todo-toggle").addEventListener("click", () => {
    const on = !Services.prefs.getBoolPref(ON, false);
    Services.prefs.setBoolPref(ON, on);
    show(on);
    if (on) input.focus();
  });
  $("todo-add").addEventListener("submit", e => {
    e.preventDefault();
    const t = input.value.trim();
    if (!t) return;
    save([...load(), { t, done: false }]);
    input.value = "";
    render();
  });
  $("todo-clear").addEventListener("click", () => { save(load().filter(x => !x.done)); render(); });
  show(Services.prefs.getBoolPref(ON, false));
})();
