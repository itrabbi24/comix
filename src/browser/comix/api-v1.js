/* about:comix-api — API tester (roadmap 32). Developed by rotexit (rotexit.com)
 * Sends requests from the browser itself (no CORS limits, like Postman), shows
 * status, time, size, headers and pretty JSON. Last 30 requests are kept in
 * pref comix.api.history (auth values are never stored). */
"use strict";

const $ = id => document.getElementById(id);
const HIST = "comix.api.history";
let last = null;

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function prettyJson(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return null; }
  return esc(JSON.stringify(obj, null, 2)).replace(
    /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    (m, str, colon, bool, num) => str ? (colon ? `<span class="k">${str}</span>${colon}` : `<span class="s">${str}</span>`)
      : bool ? `<span class="b">${bool}</span>` : `<span class="n">${num}</span>`);
}

function parseHeaders(text) {
  const h = new Headers();
  for (const line of text.split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) { try { h.append(line.slice(0, i).trim(), line.slice(i + 1).trim()); } catch {} }
  }
  return h;
}
const btype = () => document.querySelector("input[name=btype]:checked").value;

function build() {
  let url = $("url").value.trim();
  if (url && !/^[a-z]+:\/\//i.test(url)) url = (/^(localhost|127\.|\d+\.\d+\.\d+\.\d+)/.test(url) ? "http://" : "https://") + url;
  const method = $("method").value;
  const headers = parseHeaders($("headers").value);
  const a = $("authtype").value;
  if (a === "bearer" && $("auth1").value) headers.set("Authorization", "Bearer " + $("auth1").value.trim());
  if (a === "basic" && $("auth1").value) headers.set("Authorization", "Basic " + btoa(unescape(encodeURIComponent($("auth1").value + ":" + $("auth2").value))));
  let body;
  if (!["GET", "HEAD"].includes(method) && $("body").value.trim()) {
    const t = btype();
    if (t === "json") { body = $("body").value; if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json"); }
    else if (t === "form") {
      const p = new URLSearchParams();
      for (const l of $("body").value.split("\n")) { const i = l.indexOf("="); if (i > 0) p.append(l.slice(0, i).trim(), l.slice(i + 1).trim()); }
      body = p;
    } else body = $("body").value;
  }
  return { url, method, headers, body };
}

async function send(e) {
  e?.preventDefault();
  const r = build();
  if (!r.url) return;
  $("url").value = r.url;
  $("send").disabled = true;
  $("status").hidden = false;
  $("code").textContent = "…"; $("code").className = "code"; $("time").textContent = ""; $("size").textContent = "";
  $("out").textContent = "Sending…";
  const t0 = performance.now();
  try {
    const res = await fetch(r.url, { method: r.method, headers: r.headers, body: r.body, credentials: "omit", redirect: "follow", cache: "no-store" });
    const text = r.method === "HEAD" ? "" : await res.text();
    const ms = Math.round(performance.now() - t0);
    $("code").textContent = `${res.status} ${res.statusText}`;
    $("code").className = "code " + (res.status < 300 ? "ok" : res.status < 400 ? "warn" : "bad");
    $("time").textContent = `${ms} ms`;
    const bytes = new TextEncoder().encode(text).length;
    $("size").textContent = bytes > 1024 ? (bytes / 1024).toFixed(1) + " KB" : bytes + " B";
    const pj = prettyJson(text);
    if (pj) $("out").innerHTML = pj; else $("out").textContent = text || "(empty body)";
    $("rheaders").textContent = [...res.headers].map(([k, v]) => `${k}: ${v}`).join("\n");
    $("rtabs").hidden = false;
    last = text;
    remember(r);
  } catch (err) {
    $("code").textContent = "Failed"; $("code").className = "code bad";
    $("time").textContent = `${Math.round(performance.now() - t0)} ms`;
    $("out").textContent = "The request failed: " + err.message + "\nCheck the address, and that the server is running.";
  } finally {
    $("send").disabled = false;
  }
}

function history() { try { return JSON.parse(Services.prefs.getStringPref(HIST, "[]")); } catch { return []; } }
function remember(r) {
  const entry = { method: r.method, url: r.url, headers: $("headers").value, body: $("body").value, btype: btype() };
  const list = history().filter(h => !(h.method === entry.method && h.url === entry.url));
  list.unshift(entry);
  Services.prefs.setStringPref(HIST, JSON.stringify(list.slice(0, 30)));
  paintHistory();
}
function paintHistory() {
  const ul = $("history");
  ul.textContent = "";
  for (const h of history()) {
    const li = document.createElement("li");
    const b = document.createElement("b");
    b.textContent = h.method;
    li.append(b, " " + h.url.replace(/^https?:\/\//, ""));
    li.title = h.url;
    li.addEventListener("click", () => {
      $("method").value = h.method; $("url").value = h.url; $("headers").value = h.headers || ""; $("body").value = h.body || "";
      const rb = document.querySelector(`input[name=btype][value=${h.btype || "json"}]`); if (rb) rb.checked = true;
    });
    ul.append(li);
  }
}

function curl() {
  const r = build();
  const q = s => "'" + String(s).replace(/'/g, "'\\''") + "'";
  let c = `curl -X ${r.method} ${q(r.url)}`;
  for (const [k, v] of r.headers) c += ` \\\n  -H ${q(k + ": " + v)}`;
  if (r.body) c += ` \\\n  --data ${q(r.body instanceof URLSearchParams ? r.body.toString() : r.body)}`;
  return c;
}
const copy = s => Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(s);

$("req").addEventListener("submit", send);
for (const b of document.querySelectorAll("[data-tab]")) b.addEventListener("click", () => {
  for (const x of document.querySelectorAll("[data-tab]")) x.classList.toggle("on", x === b);
  for (const t of ["headers", "body", "auth"]) $("tab-" + t).hidden = t !== b.dataset.tab;
});
for (const b of document.querySelectorAll("[data-rtab]")) b.addEventListener("click", () => {
  for (const x of document.querySelectorAll("[data-rtab]")) x.classList.toggle("on", x === b);
  $("out").hidden = b.dataset.rtab !== "pretty";
  $("rheaders").hidden = b.dataset.rtab !== "rheaders";
});
$("fmt").addEventListener("click", () => { try { $("body").value = JSON.stringify(JSON.parse($("body").value), null, 2); } catch {} });
$("copy").addEventListener("click", () => last != null && copy(last));
$("curl").addEventListener("click", () => copy(curl()));
$("clear-history").addEventListener("click", () => { Services.prefs.clearUserPref(HIST); paintHistory(); });
document.addEventListener("keydown", e => { if (e.ctrlKey && e.key === "Enter") send(e); });
const pre = new URLSearchParams(location.search).get("url");
if (pre) $("url").value = pre;
paintHistory();
