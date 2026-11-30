/* about:comix-network — Comix Network inspector (v1.7.5). Developed by rotexit (rotexit.com)
 * Lists one tab's requests live (from ComixNetInspector), with status in plain words,
 * details, "Send again", "Open in API Studio" (via pref comix.api.pending) and cURL. */
"use strict";

const $ = id => document.getElementById(id);
const { ComixNetInspector } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixNetInspector.sys.mjs");
const copy = s => Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(s);
const fmtSize = b => !b ? "–" : b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : b >= 1024 ? (b / 1024).toFixed(1) + " KB" : b + " B";
const fmtTime = ms => ms >= 1000 ? (ms / 1000).toFixed(2) + " s" : ms + " ms";

let sub = null, paused = false, selected = null, type = "all";
const rowsById = new Map();

function win() { return Services.wm.getMostRecentWindow("navigator:browser"); }
function tabs() {
  const out = [];
  for (const w of Services.wm.getEnumerator("navigator:browser")) {
    for (const t of w.gBrowser.tabs) {
      const b = t.linkedBrowser, url = b.currentURI?.spec || "";
      if (!b.browsingContext || url.startsWith("about:comix-network")) continue;
      out.push({ id: b.browsingContext.id, title: t.label || url, url, tab: t, win: w });
    }
  }
  return out;
}
function paintTabs(want) {
  const sel = $("tab"), list = tabs();
  sel.textContent = "";
  for (const t of list) sel.append(new Option(t.title.slice(0, 70), t.id));
  const pick = list.find(t => t.id === want) ? want : list.find(t => /^https?:/.test(t.url))?.id ?? list[0]?.id;
  if (pick != null) sel.value = pick;
  return pick;
}

function watch(bcId) {
  sub?.stop();
  $("rows").textContent = ""; rowsById.clear(); closeDetail();
  if (bcId == null) return;
  sub = ComixNetInspector.watch(+bcId, (what, e) => {
    if (paused) return;
    if (what === "add") addRow(e); else updateRow(e);
    summary();
  });
  for (const e of sub.entries) addRow(e);
  summary();
}

function kindOf(e) {
  if (!e.done) return "wait";
  if (!e.status) return "bad";
  return ComixStatus.explain(e.status).kind;
}
function nameOf(url) {
  try { const u = new URL(url); return { name: (u.pathname.split("/").filter(Boolean).pop() || u.pathname || "/") + u.search, host: u.host }; }
  catch { return { name: url, host: "" }; }
}
function addRow(e) {
  const tr = document.createElement("tr");
  tr.addEventListener("click", () => openDetail(e));
  rowsById.set(e.id, { tr, e });
  $("rows").append(tr);
  updateRow(e);
  if (tr.previousElementSibling == null || isNearBottom()) tr.scrollIntoView({ block: "nearest" });
}
function isNearBottom() { const l = document.querySelector(".list"); return l.scrollHeight - l.scrollTop - l.clientHeight < 80; }
function updateRow(e) {
  const r = rowsById.get(e.id);
  if (!r) return;
  const { name, host } = nameOf(e.url);
  const k = kindOf(e);
  r.tr.className = "k-" + k + (selected === e ? " sel" : "");
  r.tr.textContent = "";
  const td = (cls, ...kids) => { const c = document.createElement("td"); if (cls) c.className = cls; c.append(...kids); r.tr.append(c); return c; };
  const pill = document.createElement("span"); pill.className = "pill " + k; pill.textContent = e.done ? (e.status || "Failed") : "…";
  td("c-st", pill);
  td("c-m m-" + e.method.toLowerCase(), e.method);
  const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = name;
  const hs = document.createElement("small"); hs.textContent = host;
  td("c-n", nm, hs).title = e.url;
  td("c-t", e.type);
  td("c-sz", e.fromCache ? "cache" : fmtSize(e.size));
  td("c-tm", e.done ? fmtTime(e.time) : "");
  r.tr.hidden = !visible(e);
  if (selected === e) openDetail(e, true);
}
function visible(e) {
  const q = $("q").value.trim().toLowerCase();
  if (q && !e.url.toLowerCase().includes(q)) return false;
  if (type !== "all") {
    const t = ["fetch", "doc", "js", "css", "img", "font"].includes(e.type) ? e.type : "other";
    if (t !== type) return false;
  }
  if ($("errors").checked && !(e.done && (!e.status || e.status >= 400))) return false;
  return true;
}
function refilter() {
  let n = 0;
  for (const { tr, e } of rowsById.values()) { tr.hidden = !visible(e); if (!tr.hidden) n++; }
  summary();
}
function summary() {
  const all = [...rowsById.values()].map(r => r.e);
  const errs = all.filter(e => e.done && (!e.status || e.status >= 400)).length;
  const bytes = all.reduce((s, e) => s + (e.transfer || 0), 0);
  $("summary").textContent = all.length ? `${all.length} requests · ${fmtSize(bytes)} transferred${errs ? ` · ${errs} errors` : ""}${paused ? " · paused" : ""}` : "";
  $("empty").hidden = all.length > 0;
}

/* ---------- details ---------- */
function openDetail(e, refresh) {
  if (selected && rowsById.get(selected.id)) rowsById.get(selected.id).tr.classList.remove("sel");
  selected = e;
  rowsById.get(e.id)?.tr.classList.add("sel");
  $("detail").hidden = false;
  document.body.classList.add("has-detail");
  if (!refresh) $("d-replayed").hidden = true;
  const k = kindOf(e);
  const info = e.status ? ComixStatus.explain(e.status) : null;
  $("d-code").textContent = !e.done ? "Waiting…" : e.status ? `${e.status} ${e.statusText || info.name}` : "Failed";
  $("d-code").className = "pill " + k;
  $("d-method").textContent = e.method;
  $("d-url").textContent = e.url;
  $("d-meaning").className = "meaning " + k;
  $("d-meaning").textContent = !e.done ? "Still loading." : info ? `${info.group} — ${info.text}` :
    "No answer: the request was blocked (ad blocker, request rules, CORS) or the connection failed.";
  const g = $("d-general");
  g.textContent = "";
  const add = (k, v) => { if (v === "" || v == null) return; const d = document.createElement("div"); const b = document.createElement("b"); b.textContent = k; const s = document.createElement("span"); s.textContent = v; d.append(b, s); g.append(d); };
  add("Address", e.url);
  add("Method", e.method);
  add("Type", e.type);
  add("Server", e.remote);
  add("Size", e.fromCache ? "from cache" : `${fmtSize(e.size)} (transferred ${fmtSize(e.transfer)})`);
  add("Total time", e.done ? fmtTime(e.time) : "");
  if (e.timing) {
    const t = e.timing;
    add("Timing", `DNS ${t.dns} ms · connect ${t.connect} ms · waiting for server ${t.wait} ms · download ${t.download} ms`);
  }
  const ct = e.resHeaders.find(([k]) => k.toLowerCase() === "content-type");
  add("Content type", ct?.[1]);
  for (const [id, list] of [["d-req", e.reqHeaders], ["d-res", e.resHeaders]]) {
    const tb = $(id); tb.textContent = "";
    if (!list.length) { const tr = tb.insertRow(); tr.insertCell().textContent = "No headers"; }
    for (const [k, v] of list) { const tr = tb.insertRow(); tr.insertCell().textContent = k; tr.insertCell().textContent = v; }
  }
  let body = e.body || "";
  try { body = JSON.stringify(JSON.parse(body), null, 2); } catch {}
  $("d-body").textContent = body || "This request sent no body.";
}
function closeDetail() {
  if (selected) rowsById.get(selected.id)?.tr.classList.remove("sel");
  selected = null;
  $("detail").hidden = true;
  document.body.classList.remove("has-detail");
}
const SKIP = /^(host|content-length|connection|cookie|accept-encoding|te|priority|sec-|upgrade-insecure|if-none-match|if-modified-since)/i;
function asRequest(e) {
  return {
    name: e.method + " " + nameOf(e.url).name, method: e.method, url: e.url,
    headers: e.reqHeaders.filter(([k]) => !SKIP.test(k)).map(([k, v]) => ({ k, v })),
    btype: e.body ? (/^\s*[[{]/.test(e.body) ? "json" : /^[^=&\s]+=/.test(e.body) ? "form" : "text") : "none",
    body: e.body, form: /^[^=&\s]+=/.test(e.body) && !/^\s*[[{]/.test(e.body) ? [...new URLSearchParams(e.body)].map(([k, v]) => ({ k, v })) : [],
    auth: { type: "none" },
  };
}
async function replay() {
  const e = selected;
  if (!e) return;
  const r = asRequest(e);
  const h = new Headers();
  for (const { k, v } of r.headers) try { h.append(k, v); } catch {}
  const out = $("d-replayed");
  out.hidden = false; out.className = "meaning"; out.textContent = "Sending again…";
  const t0 = performance.now();
  try {
    const res = await fetch(e.url, { method: e.method, headers: h, body: ["GET", "HEAD"].includes(e.method) ? undefined : e.body || undefined, credentials: "include", cache: "no-store" });
    const ms = Math.round(performance.now() - t0);
    const info = ComixStatus.explain(res.status);
    out.className = "meaning " + info.kind;
    out.textContent = `Sent again: ${res.status} ${res.statusText || info.name} in ${ms} ms — ${info.text}`;
  } catch (err) {
    out.className = "meaning bad";
    out.textContent = "Sent again: no answer (" + (err.message || err) + ")";
  }
}
function curl(e) {
  const q = s => "'" + String(s).replace(/'/g, "'\\''") + "'";
  let c = `curl -X ${e.method} ${q(e.url)}`;
  for (const [k, v] of e.reqHeaders) if (!SKIP.test(k)) c += ` \\\n  -H ${q(k + ": " + v)}`;
  if (e.body) c += ` \\\n  --data ${q(e.body)}`;
  return c;
}
function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove("show"), 1800);
}

/* ---------- wiring ---------- */
$("tab").addEventListener("change", () => watch(+$("tab").value));
$("tab").addEventListener("focus", () => paintTabs(+$("tab").value));
$("reload").addEventListener("click", () => {
  const t = tabs().find(x => x.id === +$("tab").value);
  if (!t) return;
  sub?.clear(); $("rows").textContent = ""; rowsById.clear(); closeDetail(); summary();
  t.tab.linkedBrowser.reload();
});
$("pause").addEventListener("click", () => { paused = !paused; $("pause").textContent = paused ? "Resume" : "Pause"; summary(); });
$("clear").addEventListener("click", () => { sub?.clear(); $("rows").textContent = ""; rowsById.clear(); closeDetail(); summary(); });
$("q").addEventListener("input", refilter);
$("errors").addEventListener("change", refilter);
for (const b of document.querySelectorAll("#types [data-t]")) b.addEventListener("click", () => {
  type = b.dataset.t;
  for (const x of document.querySelectorAll("#types [data-t]")) x.classList.toggle("on", x === b);
  refilter();
});
for (const b of document.querySelectorAll("[data-d]")) b.addEventListener("click", () => {
  for (const x of document.querySelectorAll("[data-d]")) x.classList.toggle("on", x === b);
  for (const p of ["general", "req", "res", "body"]) $("d-" + p).hidden = p !== b.dataset.d;
});
$("d-close").addEventListener("click", closeDetail);
$("d-replay").addEventListener("click", replay);
$("d-api").addEventListener("click", () => {
  if (!selected) return;
  Services.prefs.setStringPref("comix.api.pending", JSON.stringify(asRequest(selected)));
  win()?.openTrustedLinkIn("about:comix-api", "tab");
});
$("d-curl").addEventListener("click", () => { if (selected) { copy(curl(selected)); toast("cURL copied"); } });
$("d-copyurl").addEventListener("click", () => { if (selected) { copy(selected.url); toast("Address copied"); } });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeDetail(); });
addEventListener("unload", () => sub?.stop());

const want = parseInt(new URLSearchParams(location.search).get("bc"), 10);
watch(paintTabs(isNaN(want) ? null : want));
dump(`[comix] network inspector ready: watching ${$("tab").selectedOptions[0]?.textContent || "nothing"}\n`);
