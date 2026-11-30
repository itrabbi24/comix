/* Comix Downloads — a full download manager page on top of Gecko's Downloads API.
 * Runs with chrome privileges (IS_SECURE_CHROME_UI). Developed by rotexit (rotexit.com) */
"use strict";

const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
const { DownloadPaths } = ChromeUtils.importESModule("resource://gre/modules/DownloadPaths.sys.mjs");
// History list = this session's downloads + finished downloads from earlier sessions.
const { DownloadHistory } = ChromeUtils.importESModule("resource://gre/modules/DownloadHistory.sys.mjs");
const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
const $ = id => document.getElementById(id);

const TYPES = {
  video: /\.(mp4|mkv|webm|avi|mov|wmv|flv|m4v|3gp)$/i,
  audio: /\.(mp3|wav|flac|aac|ogg|m4a|opus|wma)$/i,
  image: /\.(jpe?g|png|gif|webp|avif|bmp|svg|ico|heic|tiff?)$/i,
  doc: /\.(pdf|docx?|xlsx?|pptx?|txt|rtf|odt|ods|odp|csv|epub|md)$/i,
  archive: /\.(zip|rar|7z|tar|gz|bz2|xz|iso)$/i,
  app: /\.(exe|msi|msix|appx|apk|dmg|deb|rpm|bat|cmd)$/i,
};

let list = null;        // what we show (history + session)
let sessionList = null; // where new downloads go

function localFile(path) {
  const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
  f.initWithPath(path);
  return f;
}
function openFile(d) {
  if (typeof d.launch === "function") return d.launch().catch(console.error);
  try { localFile(d.target.path).launch(); } catch (e) { console.error(e); }
}
function revealFile(d) {
  try { localFile(d.target.path).reveal(); } catch (e) { console.error(e); }
}
async function removeDownload(d) {
  try { await sessionList.remove(d); } catch {}
  try { await PlacesUtils.history.remove(d.source.url); } catch {}
  view.onDownloadRemoved(d);
}
let filter = "all";
let query = "";
const rows = new Map(); // Download -> <li>

function fmtBytes(b) {
  if (!b || b < 0) return "0 B";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return (i ? b.toFixed(b < 10 ? 1 : 0) : b) + " " + u[i];
}
function fmtTime(s) {
  if (!isFinite(s) || s < 0) return "";
  s = Math.round(s);
  if (s < 60) return s + "s left";
  if (s < 3600) return Math.floor(s / 60) + "m " + (s % 60) + "s left";
  return Math.floor(s / 3600) + "h " + Math.floor((s % 3600) / 60) + "m left";
}
function fileName(d) {
  const p = d.target.path || "";
  return p.split(/[\\/]/).pop() || d.source.url;
}
function host(d) {
  try { return new URL(d.source.url).hostname.replace(/^www\./, ""); } catch { return ""; }
}
function state(d) {
  if (d.succeeded) return d.target.exists === false ? "missing" : "done";
  if (d.error) return "failed";
  if (d.canceled && d.hasPartialData) return "paused";
  if (d.canceled) return "canceled";
  if (d.stopped) return "paused";
  return "active";
}
function matches(d) {
  const name = fileName(d);
  if (query && !(name.toLowerCase().includes(query) || d.source.url.toLowerCase().includes(query))) return false;
  if (filter === "all") return true;
  if (filter === "active") return ["active", "paused"].includes(state(d));
  return TYPES[filter]?.test(name);
}

function button(label, fn) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.addEventListener("click", e => { e.stopPropagation(); fn(); });
  return b;
}

function render(d) {
  let li = rows.get(d);
  if (!li) {
    li = document.createElement("li");
    li.className = "item";
    li.innerHTML = `<img class="ficon" alt=""><div class="body"><div class="name"></div>
      <div class="bar-wrap"><div class="bar-fill"></div></div><div class="meta"></div></div><div class="btns"></div>`;
    li.querySelector(".name").addEventListener("click", () => { if (d.succeeded) openFile(d); });
    rows.set(d, li);
    $("list").prepend(li);
  }
  const st = state(d);
  li.className = "item " + st;
  li.hidden = !matches(d);
  const name = fileName(d);
  li.querySelector(".ficon").src = "moz-icon://" + encodeURIComponent(name) + "?size=32";
  li.querySelector(".name").textContent = name;
  li.querySelector(".name").title = d.target.path || "";

  const total = d.hasProgress ? d.totalBytes : 0;
  const pct = st === "done" ? 100 : total ? Math.round((d.currentBytes / total) * 100) : 0;
  const barWrap = li.querySelector(".bar-wrap");
  barWrap.hidden = st === "done" || st === "canceled" || st === "failed" || st === "missing";
  li.querySelector(".bar-fill").style.width = (total ? pct : st === "active" ? 30 : 0) + "%";

  const meta = li.querySelector(".meta");
  const src = host(d);
  meta.textContent = "";
  const span = document.createElement("span");
  if (st === "active") {
    const left = total && d.speed ? fmtTime((total - d.currentBytes) / d.speed) : "";
    span.textContent = [total ? `${fmtBytes(d.currentBytes)} of ${fmtBytes(total)} (${pct}%)` : fmtBytes(d.currentBytes),
      d.speed ? fmtBytes(d.speed) + "/s" : "", left].filter(Boolean).join(" · ");
  } else if (st === "paused") {
    span.textContent = `Paused · ${fmtBytes(d.currentBytes)}${total ? " of " + fmtBytes(total) : ""}`;
  } else if (st === "done") {
    span.className = "ok";
    span.textContent = `Done · ${fmtBytes(d.target.size || d.totalBytes)}`;
  } else if (st === "missing") {
    span.className = "bad";
    span.textContent = "File moved or deleted";
  } else if (st === "failed") {
    span.className = "bad";
    span.textContent = "Failed" + (d.error?.becauseBlocked ? " · blocked for your safety" : "");
  } else {
    span.textContent = "Canceled";
  }
  meta.append(span, document.createTextNode(src ? "  ·  " + src : ""));

  const btns = li.querySelector(".btns");
  btns.textContent = "";
  if (st === "active") {
    btns.append(button("Pause", () => d.cancel()), button("Cancel", () => cancelFully(d)));
  } else if (st === "paused") {
    btns.append(button("Resume", () => d.start().catch(() => {})), button("Cancel", () => cancelFully(d)));
  } else if (st === "done") {
    btns.append(button("Open", () => openFile(d)), button("Show in folder", () => revealFile(d)));
  } else if (st === "failed" || st === "canceled") {
    if (!d.error?.becauseBlocked) btns.append(button("Retry", () => d.start().catch(() => {})));
  }
  btns.append(button("Remove", () => removeDownload(d)));
}

async function cancelFully(d) {
  await d.cancel();
  await d.removePartialData().catch(() => {});
  render(d);
}

function refreshSummary() {
  let active = 0, done = 0, speed = 0;
  for (const d of rows.keys()) {
    const st = state(d);
    if (st === "active") { active++; speed += d.speed || 0; }
    if (st === "done") done++;
  }
  $("total-speed").textContent = fmtBytes(speed) + "/s";
  $("summary").textContent = `${active} in progress · ${done} finished · ${rows.size} total`;
  const visible = [...rows.values()].some(li => !li.hidden);
  $("empty").hidden = visible;
}

const view = {
  onDownloadAdded(d) { render(d); refreshSummary(); },
  onDownloadChanged(d) { render(d); refreshSummary(); },
  onDownloadRemoved(d) {
    rows.get(d)?.remove();
    rows.delete(d);
    refreshSummary();
  },
};

(async () => {
  sessionList = await Downloads.getList(Downloads.ALL);
  list = await DownloadHistory.getList({ type: Downloads.ALL });
  await list.addView(view);
  window.addEventListener("unload", () => list.removeView(view));
  refreshSummary();
  // Diagnostics: only printed when browser.dom.window.dump.enabled is true.
  dump(`[comix] downloads page ready: ${rows.size} items; ${$("summary").textContent}\n`);
})().catch(e => console.error("Comix downloads:", e));

/* Filters + search */
for (const b of document.querySelectorAll(".filters button")) {
  b.addEventListener("click", () => {
    document.querySelector(".filters .on")?.classList.remove("on");
    b.classList.add("on");
    filter = b.dataset.filter;
    for (const d of rows.keys()) rows.get(d).hidden = !matches(d);
    refreshSummary();
  });
}
$("find").addEventListener("input", () => {
  query = $("find").value.trim().toLowerCase();
  for (const d of rows.keys()) rows.get(d).hidden = !matches(d);
  refreshSummary();
});

/* Bulk actions */
$("pause-all").addEventListener("click", () => { for (const d of rows.keys()) if (state(d) === "active") d.cancel(); });
$("resume-all").addEventListener("click", () => { for (const d of rows.keys()) if (state(d) === "paused") d.start().catch(() => {}); });
$("clear").addEventListener("click", async () => {
  for (const d of [...rows.keys()]) if (["done", "canceled", "missing", "failed"].includes(state(d))) await removeDownload(d);
});
$("open-folder").addEventListener("click", async () => {
  const dir = await Downloads.getPreferredDownloadsDirectory();
  const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
  f.initWithPath(dir);
  try { f.reveal(); } catch { f.launch(); }
});

/* Add a download by link */
$("add").addEventListener("submit", async e => {
  e.preventDefault();
  const raw = $("add-url").value.trim();
  let url;
  try { url = new URL(raw); } catch { $("add-msg").textContent = "That doesn't look like a link."; return; }
  if (!/^(https?|ftp):$/.test(url.protocol)) { $("add-msg").textContent = "Only http, https and ftp links can be downloaded."; return; }
  // v1.7: Turbo (multi-part) for http/https
  if ($("add-turbo").checked && /^https?:$/.test(url.protocol)) {
    try {
      const job = await Turbo.add(url.href);
      $("add-url").value = "";
      $("add-msg").textContent = "Turbo download started.";
    } catch (err) { $("add-msg").textContent = err.message; }
    return;
  }
  try {
    const dir = await Downloads.getPreferredDownloadsDirectory();
    let name = decodeURIComponent(url.pathname.split("/").pop() || "") || url.hostname;
    name = DownloadPaths.sanitize(name) || "download";
    const target = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    target.initWithPath(dir);
    target.append(name);
    const unique = DownloadPaths.createNiceUniqueFile(target);
    const d = await Downloads.createDownload({ source: url.href, target: unique.path });
    await sessionList.add(d);
    d.start().catch(() => {});
    $("add-url").value = "";
    $("add-msg").textContent = `Downloading ${unique.leafName}…`;
  } catch (err) {
    console.error(err);
    $("add-msg").textContent = "Couldn't start that download.";
  }
});

setInterval(refreshSummary, 2000);

/* ---------- v1.7 Comix Turbo list ---------- */
const { ComixTurbo: Turbo } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixTurbo.sys.mjs");
Turbo.load();
const tRows = new Map();
const STATE = { queued: "Starting…", running: "", paused: "Paused", joining: "Joining parts…", done: "Done", failed: "Failed", canceled: "Canceled" };
function turboRow(job) {
  let li = tRows.get(job);
  if (!li) {
    li = document.createElement("li");
    li.className = "item turbo-item";
    li.innerHTML = `<div class="t-main"><div class="t-name"></div><div class="t-meta"></div>
      <div class="segs" aria-hidden="true"></div></div><div class="t-actions"></div>`;
    tRows.set(job, li);
    $("turbo-list").prepend(li);
  }
  li.querySelector(".t-name").textContent = job.name || job.url;
  const st = STATE[job.state] ?? job.state;
  const meta = job.state === "running"
    ? `${fmtBytes(job.received)} of ${job.size ? fmtBytes(job.size) : "?"} · ${job.progress}% · ${fmtBytes(job.speed)}/s · ${job.parts.length} parts` +
      (job.speed && job.size ? " · " + fmtTime((job.size - job.received) / job.speed) : "")
    : job.state === "failed" ? `Failed: ${job.error}` : job.state === "done" ? `${fmtBytes(job.size)} · ${job.target}` : `${st} · ${job.progress}%`;
  li.querySelector(".t-meta").textContent = meta;
  li.dataset.state = job.state;
  const segs = li.querySelector(".segs");
  if (segs.children.length !== job.parts.length) segs.replaceChildren(...job.parts.map(() => { const s = document.createElement("span"); s.append(document.createElement("i")); return s; }));
  job.parts.forEach((p, i) => {
    const len = p.to >= 0 ? p.to - p.from + 1 : (job.size || 1);
    segs.children[i].firstChild.style.width = Math.min(100, (p.got / len) * 100) + "%";
  });
  const acts = li.querySelector(".t-actions");
  const btn = (label, fn) => { const b = document.createElement("button"); b.className = "ghost"; b.textContent = label; b.onclick = fn; return b; };
  const list = [];
  if (job.state === "running") list.push(btn("Pause", () => Turbo.pause(job)));
  if (["paused", "failed"].includes(job.state)) list.push(btn("Resume", () => Turbo.resume(job)));
  if (job.state === "done") list.push(btn("Open", () => Turbo.open(job)), btn("Show in folder", () => Turbo.reveal(job)), btn("Remove", () => Turbo.remove(job)));
  else list.push(btn("Cancel", () => Turbo.cancel(job)));
  acts.replaceChildren(...list);
}
function paintTurbo() {
  for (const [job, li] of tRows) if (!Turbo.jobs.includes(job)) { li.remove(); tRows.delete(job); }
  for (const job of Turbo.jobs) turboRow(job);
  $("turbo").hidden = !Turbo.jobs.length;
}
const offTurbo = Turbo.on(job => (job ? turboRow(job) : paintTurbo(), $("turbo").hidden = !Turbo.jobs.length));
addEventListener("unload", offTurbo);
paintTurbo();
$("t-parts").value = String(Services.prefs.getIntPref("comix.turbo.parts", 8));
$("t-limit").value = String(Services.prefs.getIntPref("comix.turbo.limitKBps", 0));
$("t-folders").checked = Services.prefs.getBoolPref("comix.turbo.folders", true);
$("t-parts").onchange = e => Services.prefs.setIntPref("comix.turbo.parts", +e.target.value);
$("t-limit").onchange = e => Services.prefs.setIntPref("comix.turbo.limitKBps", +e.target.value);
$("t-folders").onchange = e => Services.prefs.setBoolPref("comix.turbo.folders", e.target.checked);
$("add-turbo").checked = Services.prefs.getBoolPref("comix.turbo.default", true);
$("add-turbo").onchange = e => Services.prefs.setBoolPref("comix.turbo.default", e.target.checked);
if (location.hash.startsWith("#turbo=")) { $("add-url").value = decodeURIComponent(location.hash.slice(7)); $("add").requestSubmit(); }
