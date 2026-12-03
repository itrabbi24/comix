/* about:comix-api — Comix API Studio (v1.7.4, Postman-style). Developed by rotexit (rotexit.com)
 * Sends requests from the browser itself (no CORS limits). Collections, environments
 * with {{variables}}, params/headers/form tables, auth, cURL paste/copy, status in plain words.
 * Storage (prefs, JSON): comix.api.history (last 30, auth never stored),
 * comix.api.collections, comix.api.envs, comix.api.env (selected environment).
 * The first simple version is kept as api-v1.html/js/css. */
"use strict";

const $ = id => document.getElementById(id);
const P = { hist: "comix.api.history", coll: "comix.api.collections", envs: "comix.api.envs", env: "comix.api.env" };
const load = (k, d) => { try { return JSON.parse(Services.prefs.getStringPref(k, "")) ?? d; } catch { return d; } };
const store = (k, v) => Services.prefs.setStringPref(k, JSON.stringify(v));
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const copy = s => Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(s);

let state = { btype: "none", savedAt: null }; // savedAt = { c: collection index, r: request index }
let lastText = null, lastBuf = null, lastType = "", outHTML = "", lang = "curl";

/* ---------- key/value tables ---------- */
const kv = {}; // id -> rows [{on,k,v}]
function kvRows(id) { return kv[id].filter(r => r.k.trim()); }
function kvSet(id, rows) { kv[id] = rows.map(r => ({ on: r.on !== false, k: r.k || "", v: r.v || "" })); kvPaint(id); }
function kvPaint(id) {
  const box = $("kv-" + id);
  if (!kv[id].length || kv[id].at(-1).k || kv[id].at(-1).v) kv[id].push({ on: true, k: "", v: "" });
  box.textContent = "";
  kv[id].forEach((r, i) => {
    const row = document.createElement("div");
    row.className = "kv-row";
    const on = Object.assign(document.createElement("input"), { type: "checkbox", checked: r.on, title: "Use this row" });
    const k = Object.assign(document.createElement("input"), { type: "text", value: r.k, placeholder: id === "env" ? "variable" : "key", spellcheck: false });
    const v = Object.assign(document.createElement("input"), { type: "text", value: r.v, placeholder: "value", spellcheck: false });
    const del = Object.assign(document.createElement("button"), { type: "button", className: "icon", textContent: "×", title: "Remove" });
    const last = i === kv[id].length - 1;
    if (last) { on.style.visibility = "hidden"; del.style.visibility = "hidden"; }
    on.addEventListener("change", () => { r.on = on.checked; kvChanged(id); });
    for (const [el, f] of [[k, "k"], [v, "v"]]) el.addEventListener("input", () => {
      r[f] = el.value; kvChanged(id);
      if (last && (r.k || r.v)) { kv[id].push({ on: true, k: "", v: "" }); const pos = el.selectionStart; kvPaint(id); const again = box.children[i].querySelectorAll("input[type=text]")[f === "k" ? 0 : 1]; again.focus(); again.setSelectionRange(pos, pos); }
    });
    del.addEventListener("click", () => { kv[id].splice(i, 1); kvPaint(id); kvChanged(id); });
    row.append(on, k, v, del);
    box.append(row);
  });
}
function kvChanged(id) {
  if (id === "params") paramsToUrl();
  if (id === "env") saveEnvVars();
  counts();
}

/* ---------- params <-> url ---------- */
let syncing = false;
function urlToParams() {
  if (syncing) return;
  const u = $("url").value, q = u.indexOf("?");
  const rows = q < 0 ? [] : u.slice(q + 1).split("#")[0].split("&").filter(Boolean).map(p => {
    const i = p.indexOf("="), dec = s => { try { return decodeURIComponent(s.replace(/\+/g, " ")); } catch { return s; } };
    return i < 0 ? { k: dec(p), v: "" } : { k: dec(p.slice(0, i)), v: dec(p.slice(i + 1)) };
  });
  const off = kv.params.filter(r => !r.on && r.k);
  kvSet("params", [...rows, ...off]);
  counts();
}
function paramsToUrl() {
  const u = $("url").value, q = u.indexOf("?");
  const base = q < 0 ? u : u.slice(0, q);
  const enc = s => /\{\{.*\}\}/.test(s) ? s : encodeURIComponent(s);
  const qs = kvRows("params").filter(r => r.on).map(r => enc(r.k) + (r.v !== "" ? "=" + enc(r.v) : "")).join("&");
  syncing = true; $("url").value = base + (qs ? "?" + qs : ""); syncing = false;
}

/* ---------- environments ---------- */
function envs() { const e = load(P.envs, null); return Array.isArray(e) && e.length ? e : [{ name: "No environment", vars: [] }]; }
function envIndex() { return Math.min(Services.prefs.getIntPref(P.env, 0), envs().length - 1); }
function vars() { const m = {}; for (const r of envs()[envIndex()].vars || []) if (r.on !== false && r.k) m[r.k.trim()] = r.v; return m; }
const sub = s => String(s ?? "").replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (m, n) => n in vars() ? vars()[n] : m);
function paintEnvs() {
  for (const sel of [$("env"), $("env2")]) {
    sel.textContent = "";
    envs().forEach((e, i) => sel.append(new Option(e.name, i)));
    sel.value = envIndex();
  }
}
function saveEnvVars() {
  const all = envs(), i = +$("env2").value;
  all[i].vars = kvRows("env");
  store(P.envs, all);
}

/* ---------- build request ---------- */
function build({ substitute = true } = {}) {
  const S = substitute ? sub : s => s;
  let url = S($("url").value.trim());
  if (url && !/^[a-z]+:\/\//i.test(url)) url = (/^(localhost|127\.|\d+\.\d+\.\d+\.\d+)/.test(url) ? "http://" : "https://") + url;
  const method = $("method").value;
  const headers = [];
  for (const r of kvRows("headers")) if (r.on) headers.push([S(r.k), S(r.v)]);
  const has = n => headers.some(([k]) => k.toLowerCase() === n.toLowerCase());
  const a = $("authtype").value, a1 = S($("auth1").value.trim()), a2 = S($("auth2").value);
  if (a === "bearer" && a1) headers.push(["Authorization", "Bearer " + a1]);
  if (a === "basic" && a1) headers.push(["Authorization", "Basic " + btoa(unescape(encodeURIComponent(a1 + ":" + a2)))]);
  if (a === "apikey" && a1) headers.push([a1, a2]);
  let body;
  if (!["GET", "HEAD"].includes(method)) {
    if (state.btype === "json" && $("body").value.trim()) { body = S($("body").value); if (!has("Content-Type")) headers.push(["Content-Type", "application/json"]); }
    else if (state.btype === "text" && $("body").value) { body = S($("body").value); if (!has("Content-Type")) headers.push(["Content-Type", "text/plain"]); }
    else if (state.btype === "form") {
      const p = new URLSearchParams();
      for (const r of kvRows("form")) if (r.on) p.append(S(r.k), S(r.v));
      if ([...p].length) body = p.toString(), has("Content-Type") || headers.push(["Content-Type", "application/x-www-form-urlencoded"]);
    }
  }
  return { url, method, headers, body };
}

/* current editor -> plain object (for history and collections) */
function snapshot(withAuth) {
  return {
    name: $("name").value.trim(), method: $("method").value, url: $("url").value.trim(),
    headers: kvRows("headers"), btype: state.btype, body: $("body").value, form: kvRows("form"),
    auth: withAuth ? { type: $("authtype").value, a1: $("auth1").value, a2: $("auth2").value } : { type: $("authtype").value },
  };
}
function restore(r, savedAt = null) {
  $("name").value = r.name || "";
  $("method").value = r.method || "GET";
  $("url").value = r.url || "";
  kvSet("headers", r.headers || []);
  kvSet("form", r.form || []);
  $("body").value = r.body || "";
  setBtype(r.btype || "none");
  $("authtype").value = r.auth?.type || "none";
  $("auth1").value = r.auth?.a1 || ""; $("auth2").value = r.auth?.a2 || "";
  authUI();
  urlToParams();
  state.savedAt = savedAt;
  savedIn();
}

/* ---------- send ---------- */
function pretty(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return null; }
  return esc(JSON.stringify(obj, null, 2)).replace(
    /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    (m, str, colon, bool, num) => str ? (colon ? `<span class="k">${str}</span>${colon}` : `<span class="s">${str}</span>`)
      : bool ? `<span class="b">${bool}</span>` : `<span class="n">${num}</span>`);
}
const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : b >= 1024 ? (b / 1024).toFixed(1) + " KB" : b + " B";

let inFlight = null; // v1.7.6: AbortController of the running request (Send turns into Cancel)
async function send(e) {
  e?.preventDefault();
  if (inFlight) { inFlight.abort(new Error("Cancelled.")); return; }
  if (/^\s*curl\s/i.test($("url").value)) { importCurl($("url").value); return; }
  const r = build();
  if (!r.url) { $("url").focus(); return; }
  // $("send").disabled = true; // v1.7.6: button stays active as "Cancel"
  $("send").classList.add("busy"); $("send").firstChild.textContent = "Cancel ";
  $("resp-empty").hidden = true; $("resp-full").hidden = false;
  $("code").textContent = "Sending…"; $("code").className = "pill";
  $("time").textContent = "–"; $("size").textContent = "–"; $("meaning").textContent = "";
  $("out").textContent = ""; $("raw").textContent = ""; $("rheaders").textContent = ""; $("rsearch").value = "";
  $("preview-tab").hidden = true; $("preview").textContent = "";
  if (!$("preview").hidden) document.querySelector("[data-rtab=pretty]").click();
  const t0 = performance.now();
  try {
    const h = new Headers();
    for (const [k, v] of r.headers) { try { h.append(k, v); } catch {} }
    const secs = Math.max(1, parseFloat($("timeout").value) || 30);
    const ctl = new AbortController(); inFlight = ctl;
    const timer = setTimeout(() => ctl.abort(new Error(`No answer after ${secs} seconds (timeout). You can change it in Settings.`)), secs * 1000);
    const res = await fetch(r.url, { method: r.method, headers: h, body: r.body, signal: ctl.signal,
      credentials: $("cookies").checked ? "include" : "omit", redirect: $("redirects").checked ? "follow" : "manual", cache: "no-store" });
    const buf = r.method === "HEAD" ? new ArrayBuffer(0) : await res.arrayBuffer();
    clearTimeout(timer);
    lastBuf = buf; lastType = res.headers.get("content-type") || "";
    preview();
    const text = new TextDecoder().decode(buf);
    const ms = Math.round(performance.now() - t0);
    const info = ComixStatus.explain(res.status);
    $("code").textContent = `${res.status} ${res.statusText || info.name}`;
    $("code").className = "pill " + info.kind;
    $("meaning").textContent = info.text ? `${info.group} — ${info.text}` : "";
    $("meaning").className = "meaning " + info.kind;
    $("time").textContent = ms + " ms";
    $("size").textContent = fmtSize(buf.byteLength);
    const pj = pretty(text);
    if (pj) $("out").innerHTML = pj; else $("out").textContent = text || "(empty body)";
    outHTML = $("out").innerHTML;
    $("raw").textContent = text || "(empty body)";
    const hs = [...res.headers];
    $("n-rh").textContent = hs.length || "";
    for (const [k, v] of hs) { const tr = $("rheaders").insertRow(); tr.insertCell().textContent = k; tr.insertCell().textContent = v; }
    lastText = text;
    remember();
  } catch (err) {
    $("code").textContent = "Failed"; $("code").className = "pill bad";
    $("time").textContent = Math.round(performance.now() - t0) + " ms";
    $("meaning").className = "meaning bad";
    $("meaning").textContent = "No answer from the server. Check the address, your internet, and that the server is running.";
    $("out").textContent = String(err.message || err);
    lastText = null;
  } finally {
    inFlight = null;
    $("send").disabled = false;
    $("send").classList.remove("busy"); $("send").firstChild.textContent = "Send ";
  }
}

/* ---------- cURL ---------- */
function toCurl() {
  const r = build();
  const q = s => "'" + String(s).replace(/'/g, "'\\''") + "'";
  let c = `curl -X ${r.method} ${q(r.url)}`;
  for (const [k, v] of r.headers) c += ` \\\n  -H ${q(k + ": " + v)}`;
  if (r.body) c += ` \\\n  --data ${q(r.body)}`;
  return c;
}
function importCurl(cmd) {
  const t = [];
  const re = /'((?:[^'\\]|'\\'')*)'|"((?:[^"\\]|\\.)*)"|(\S+)/g;
  for (const m of cmd.replace(/\\\r?\n/g, " ").matchAll(re)) t.push(m[1] != null ? m[1].replace(/'\\''/g, "'") : m[2] != null ? m[2].replace(/\\(.)/g, "$1") : m[3]);
  let method = null, url = "", headers = [], body = null, user = null;
  for (let i = 1; i < t.length; i++) {
    const a = t[i];
    if (a === "-X" || a === "--request") method = t[++i].toUpperCase();
    else if (a === "-H" || a === "--header") { const h = t[++i], j = h.indexOf(":"); if (j > 0) headers.push({ k: h.slice(0, j).trim(), v: h.slice(j + 1).trim() }); }
    else if (/^(-d|--data|--data-raw|--data-binary|--data-urlencode)$/.test(a)) body = (body ? body + "&" : "") + t[++i];
    else if (a === "-u" || a === "--user") user = t[++i];
    else if (a === "--url") url = t[++i];
    else if (/^-/.test(a)) { if (/^-(A|e|b|o|x|m|-user-agent|-referer|-cookie|-output|-proxy|-max-time)$/.test(a)) i++; }
    else if (!url) url = a;
  }
  const ct = headers.find(h => h.k.toLowerCase() === "content-type");
  let btype = "none", form = [];
  if (body != null) {
    const isJson = /json/i.test(ct?.v || "") || /^\s*[[{]/.test(body);
    if (isJson) btype = "json";
    else if (/^[^=&\s]+=/.test(body)) { btype = "form"; form = [...new URLSearchParams(body)].map(([k, v]) => ({ k, v })); }
    else btype = "text";
    if (btype !== "text" && ct) headers = headers.filter(h => h !== ct);
  }
  const ah = headers.find(h => h.k.toLowerCase() === "authorization" && /^bearer /i.test(h.v));
  let auth = { type: "none" };
  if (ah) { auth = { type: "bearer", a1: ah.v.replace(/^bearer /i, "") }; headers = headers.filter(h => h !== ah); }
  else if (user) { const j = user.indexOf(":"); auth = { type: "basic", a1: j < 0 ? user : user.slice(0, j), a2: j < 0 ? "" : user.slice(j + 1) }; }
  restore({ name: "", method: method || (body != null ? "POST" : "GET"), url, headers, btype, body: btype === "form" ? "" : body || "", form, auth });
  toast("cURL command imported");
}

/* ---------- v1.7.5: preview, search, save, code snippets, new request ---------- */
function preview() {
  const box = $("preview");
  box.textContent = "";
  const t = lastType.toLowerCase();
  if (t.startsWith("image/")) {
    let bin = "";
    const u8 = new Uint8Array(lastBuf);
    for (let i = 0; i < u8.length; i += 32768) bin += String.fromCharCode(...u8.subarray(i, i + 32768));
    const img = document.createElement("img");
    img.src = `data:${t.split(";")[0]};base64,${btoa(bin)}`;
    img.alt = "Response image";
    box.append(img);
  } else if (t.includes("text/html")) {
    const f = document.createElement("iframe");
    f.setAttribute("sandbox", ""); // no scripts, no cookies: only a look at the page
    f.src = URL.createObjectURL(new Blob([lastBuf], { type: "text/html" }));
    box.append(f);
  } else return;
  $("preview-tab").hidden = false;
}
function searchResponse() {
  const out = $("out"), q = $("rsearch").value.trim();
  out.innerHTML = outHTML;
  if (!q) return;
  const needle = q.toLowerCase();
  // highlight inside text nodes only, so the JSON colour spans stay intact
  const walker = document.createTreeWalker(out, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let first = null, count = 0;
  for (const n of nodes) {
    const low = n.data.toLowerCase();
    if (!low.includes(needle)) continue;
    const frag = document.createDocumentFragment();
    let at = 0, i;
    while ((i = low.indexOf(needle, at)) >= 0) {
      frag.append(n.data.slice(at, i));
      const mk = document.createElement("mark");
      mk.textContent = n.data.slice(i, i + needle.length);
      frag.append(mk);
      first ??= mk; count++;
      at = i + needle.length;
    }
    frag.append(n.data.slice(at));
    n.replaceWith(frag);
  }
  first?.scrollIntoView({ block: "center" });
  if (!count) toast("Not found in the response");
}
async function saveFile() {
  if (!lastBuf) return;
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(window.browsingContext, "Save response", Ci.nsIFilePicker.modeSave);
  const t = lastType.toLowerCase();
  const ext = t.includes("json") ? "json" : t.includes("html") ? "html" : t.includes("xml") ? "xml" : t.startsWith("image/") ? t.split(/[/;+]/)[1] : "txt";
  fp.defaultString = "response." + ext;
  const rv = await new Promise(res => fp.open(res));
  if (rv === Ci.nsIFilePicker.returnCancel) return;
  await IOUtils.write(fp.file.path, new Uint8Array(lastBuf));
  toast("Saved " + fp.file.leafName);
}
function codeSnippet() {
  const r = build();
  const hs = Object.fromEntries(r.headers);
  const J = v => JSON.stringify(v, null, 2);
  const ind = (s, pad) => s.split("\n").join("\n" + pad);
  const isJson = /json/i.test(hs["Content-Type"] || "");
  let jsonBody = null;
  if (r.body && isJson) { try { jsonBody = JSON.parse(r.body); } catch {} }
  switch (lang) {
    case "fetch":
      return [
        `const res = await fetch(${J(r.url)}, {`,
        `  method: ${J(r.method)},`,
        `  headers: ${ind(J(hs), "  ")},`,
        ...(r.body ? [jsonBody != null ? `  body: JSON.stringify(${ind(J(jsonBody), "  ")}),` : `  body: ${J(r.body)},`] : []),
        `});`,
        `const data = await res.${isJson || lastType.includes("json") ? "json" : "text"}();`,
        `console.log(res.status, data);`].join("\n");
    case "axios":
      return [
        `import axios from "axios";`, ``,
        `const res = await axios({`,
        `  method: ${J(r.method.toLowerCase())},`,
        `  url: ${J(r.url)},`,
        `  headers: ${ind(J(hs), "  ")},`,
        ...(r.body ? [`  data: ${jsonBody != null ? ind(J(jsonBody), "  ") : J(r.body)},`] : []),
        `  timeout: ${(parseFloat($("timeout").value) || 30) * 1000},`,
        `});`,
        `console.log(res.status, res.data);`].join("\n");
    case "python": {
      const py = v => J(v).replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False").replace(/\bnull\b/g, "None");
      return [
        `import requests`, ``,
        `res = requests.request(`,
        `    ${J(r.method)},`,
        `    ${J(r.url)},`,
        `    headers=${ind(py(hs), "    ")},`,
        ...(r.body ? [jsonBody != null ? `    json=${ind(py(jsonBody), "    ")},` : `    data=${J(r.body)},`] : []),
        `    timeout=${parseFloat($("timeout").value) || 30},`,
        `)`,
        `print(res.status_code, res.text)`].join("\n");
    }
    case "php": {
      const q = s => "'" + String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
      return [
        `<?php`,
        `$ch = curl_init(${q(r.url)});`,
        `curl_setopt_array($ch, [`,
        `    CURLOPT_CUSTOMREQUEST => ${q(r.method)},`,
        `    CURLOPT_RETURNTRANSFER => true,`,
        `    CURLOPT_HTTPHEADER => [`,
        ...r.headers.map(([k, v]) => `        ${q(k + ": " + v)},`),
        `    ],`,
        ...(r.body ? [`    CURLOPT_POSTFIELDS => ${q(r.body)},`] : []),
        `]);`,
        `$body = curl_exec($ch);`,
        `echo curl_getinfo($ch, CURLINFO_HTTP_CODE), PHP_EOL, $body;`].join("\n");
    }
    default: return toCurl();
  }
}
function paintCode() { $("code-out").textContent = codeSnippet(); }
function newRequest() {
  restore({ name: "", method: "GET", url: "", headers: [], btype: "none", body: "", form: [], auth: { type: "none" } });
  $("resp-full").hidden = true; $("resp-empty").hidden = false;
  lastText = lastBuf = null;
  $("url").focus();
}

/* ---------- history ---------- */
function remember() {
  const s = snapshot(false);
  const list = load(P.hist, []).filter(h => !(h.method === s.method && h.url === s.url));
  list.unshift({ ...s, at: Date.now(), code: $("code").textContent.split(" ")[0] });
  store(P.hist, list.slice(0, 30));
  paintHistory();
}
function methodTag(m) { const b = document.createElement("b"); b.className = "m m-" + m.toLowerCase(); b.textContent = m === "DELETE" ? "DEL" : m === "OPTIONS" ? "OPT" : m; return b; }
function paintHistory() {
  const box = $("history");
  box.textContent = "";
  const list = load(P.hist, []);
  if (!list.length) { box.innerHTML = '<p class="muted small">Requests you send show up here.</p>'; return; }
  for (const h of list) {
    const it = document.createElement("button");
    it.className = "item";
    it.title = h.url;
    const span = document.createElement("span");
    span.textContent = h.url.replace(/^https?:\/\//, "");
    it.append(methodTag(h.method), span);
    it.addEventListener("click", () => restore(h));
    box.append(it);
  }
}

/* ---------- collections ---------- */
function colls() { return load(P.coll, []); }
function paintColls() {
  const box = $("colls");
  box.textContent = "";
  const all = colls();
  if (!all.length) { box.innerHTML = '<p class="muted small">Save requests into collections to keep them. Press <kbd>Ctrl</kbd><kbd>S</kbd>.</p>'; return; }
  all.forEach((c, ci) => {
    const d = document.createElement("details");
    d.open = c.open !== false;
    d.addEventListener("toggle", () => { const a = colls(); a[ci].open = d.open; store(P.coll, a); });
    const s = document.createElement("summary");
    const nm = document.createElement("span"); nm.textContent = c.name;
    const n = document.createElement("i"); n.textContent = c.requests.length;
    const ren = Object.assign(document.createElement("button"), { className: "icon", textContent: "✎", title: "Rename collection" });
    const del = Object.assign(document.createElement("button"), { className: "icon", textContent: "×", title: "Delete collection" });
    ren.addEventListener("click", e => { e.preventDefault(); const v = prompt("Collection name", c.name); if (v?.trim()) { const a = colls(); a[ci].name = v.trim(); store(P.coll, a); paintColls(); } });
    del.addEventListener("click", e => {
      e.preventDefault();
      if (!confirm(`Delete the collection "${c.name}" and its ${c.requests.length} requests?`)) return;
      const a = colls(); a.splice(ci, 1); store(P.coll, a);
      if (state.savedAt?.c === ci) state.savedAt = null; else if (state.savedAt?.c > ci) state.savedAt.c--;
      paintColls(); savedIn();
    });
    s.append(nm, n, ren, del);
    d.append(s);
    c.requests.forEach((r, ri) => {
      const row = document.createElement("div"); row.className = "item-row";
      const it = document.createElement("button"); it.className = "item";
      if (state.savedAt?.c === ci && state.savedAt?.r === ri) it.classList.add("on");
      const span = document.createElement("span"); span.textContent = r.name || r.url;
      it.title = r.url;
      it.append(methodTag(r.method), span);
      it.addEventListener("click", () => { restore(r, { c: ci, r: ri }); paintColls(); });
      const x = Object.assign(document.createElement("button"), { className: "icon", textContent: "×", title: "Remove request" });
      x.addEventListener("click", () => {
        const a = colls(); a[ci].requests.splice(ri, 1); store(P.coll, a);
        if (state.savedAt?.c === ci) state.savedAt = state.savedAt.r === ri ? null : state.savedAt.r > ri ? { c: ci, r: state.savedAt.r - 1 } : state.savedAt;
        paintColls(); savedIn();
      });
      row.append(it, x);
      d.append(row);
    });
    box.append(d);
  });
}
function newCollection(name) {
  const a = colls(); a.push({ name, requests: [], open: true }); store(P.coll, a); paintColls(); return a.length - 1;
}
function savedIn() {
  const c = state.savedAt && colls()[state.savedAt.c];
  $("saved-in").textContent = c ? "in " + c.name : "";
}
function save() {
  if (state.savedAt && colls()[state.savedAt.c]?.requests[state.savedAt.r]) {
    const a = colls(); a[state.savedAt.c].requests[state.savedAt.r] = snapshot(true); store(P.coll, a);
    paintColls(); toast("Saved"); return;
  }
  const sel = $("save-coll");
  sel.textContent = "";
  colls().forEach((c, i) => sel.append(new Option(c.name, i)));
  sel.append(new Option("+ New collection…", "new"));
  $("save-name").value = $("name").value || ($("method").value + " " + $("url").value.replace(/^https?:\/\//, "").split("?")[0]).slice(0, 60);
  $("dlg-save").showModal();
  $("save-name").select();
}
$("save-ok").addEventListener("click", () => {
  let ci = $("save-coll").value;
  if (ci === "new") { const n = prompt("Collection name", "My API"); if (!n?.trim()) return; ci = newCollection(n.trim()); }
  ci = +ci;
  $("name").value = $("save-name").value.trim();
  const a = colls(); a[ci].requests.push(snapshot(true)); store(P.coll, a);
  state.savedAt = { c: ci, r: a[ci].requests.length - 1 };
  $("dlg-save").close(); paintColls(); savedIn(); toast("Saved to " + a[ci].name);
});
$("save-cancel").addEventListener("click", () => $("dlg-save").close());
$("coll-new").addEventListener("click", () => { const n = prompt("Collection name", "My API"); if (n?.trim()) newCollection(n.trim()); });

/* ---------- UI bits ---------- */
function counts() {
  const n = id => kvRows(id).filter(r => r.on).length || "";
  $("n-params").textContent = n("params");
  $("n-headers").textContent = n("headers");
  $("n-body").textContent = state.btype === "none" ? "" : "•";
  $("n-auth").textContent = $("authtype").value === "none" ? "" : "•";
}
function setBtype(t) {
  state.btype = t;
  for (const b of document.querySelectorAll("#btype [data-b]")) b.classList.toggle("on", b.dataset.b === t);
  $("body").hidden = !(t === "json" || t === "text");
  $("kv-form").hidden = t !== "form";
  $("body-none").hidden = t !== "none";
  $("fmt").hidden = t !== "json";
  $("body").placeholder = t === "json" ? '{ "name": "Comix" }' : "Plain text body";
  counts();
}
function authUI() {
  const t = $("authtype").value;
  $("a1l").hidden = t === "none"; $("a2l").hidden = t === "none" || t === "bearer";
  $("a1l").firstChild.textContent = t === "basic" ? "User " : t === "apikey" ? "Header name " : "Token ";
  $("a2l").firstChild.textContent = t === "apikey" ? "Value " : "Password ";
  $("auth1").placeholder = t === "apikey" ? "X-API-Key" : t === "bearer" ? "{{token}}" : "";
  counts();
}
let toastTimer;
function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}

for (const b of document.querySelectorAll("[data-tab]")) b.addEventListener("click", () => {
  for (const x of document.querySelectorAll("[data-tab]")) x.classList.toggle("on", x === b);
  for (const t of ["params", "headers", "body", "auth", "code", "settings"]) $("tab-" + t).hidden = t !== b.dataset.tab;
  if (b.dataset.tab === "code") paintCode();
});
for (const b of document.querySelectorAll("#lang [data-l]")) b.addEventListener("click", () => {
  lang = b.dataset.l;
  for (const x of document.querySelectorAll("#lang [data-l]")) x.classList.toggle("on", x === b);
  paintCode();
});
$("code-copy").addEventListener("click", () => { copy(codeSnippet()); toast("Code copied"); });
$("new-req").addEventListener("click", newRequest);
$("savefile").addEventListener("click", saveFile);
$("rsearch").addEventListener("input", searchResponse);
for (const b of document.querySelectorAll("[data-rtab]")) b.addEventListener("click", () => {
  for (const x of document.querySelectorAll("[data-rtab]")) x.classList.toggle("on", x === b);
  $("out").hidden = b.dataset.rtab !== "pretty";
  $("raw").hidden = b.dataset.rtab !== "raw";
  $("rheaders").hidden = b.dataset.rtab !== "rheaders";
  $("preview").hidden = b.dataset.rtab !== "preview";
});
for (const b of document.querySelectorAll("[data-side]")) b.addEventListener("click", () => {
  for (const x of document.querySelectorAll("[data-side]")) x.classList.toggle("on", x === b);
  $("side-coll").hidden = b.dataset.side !== "coll";
  $("side-hist").hidden = b.dataset.side !== "hist";
});
for (const b of document.querySelectorAll("#btype [data-b]")) b.addEventListener("click", () => setBtype(b.dataset.b));
$("fmt").addEventListener("click", () => { try { $("body").value = JSON.stringify(JSON.parse($("body").value), null, 2); } catch { toast("The body is not valid JSON"); } });
$("authtype").addEventListener("change", authUI);
$("url").addEventListener("input", urlToParams);
$("url").addEventListener("paste", () => setTimeout(() => { if (/^\s*curl\s/i.test($("url").value)) importCurl($("url").value); }));
$("req").addEventListener("submit", send);
$("save").addEventListener("click", save);
$("copy").addEventListener("click", () => { if (lastText != null) { copy(lastText); toast("Response copied"); } });
$("curl").addEventListener("click", () => { copy(toCurl()); toast("cURL copied"); });
$("clear-history").addEventListener("click", () => { Services.prefs.clearUserPref(P.hist); paintHistory(); });

$("env").addEventListener("change", () => { Services.prefs.setIntPref(P.env, +$("env").value); paintEnvs(); });
$("env-edit").addEventListener("click", () => { paintEnvs(); kvSet("env", envs()[+$("env2").value].vars || []); $("dlg-env").showModal(); });
$("env2").addEventListener("change", () => kvSet("env", envs()[+$("env2").value].vars || []));
$("env-add").addEventListener("click", () => {
  const n = prompt("Environment name", envs().length < 2 ? "Local" : "Production");
  if (!n?.trim()) return;
  const all = load(P.envs, null)?.length ? envs() : [];
  all.push({ name: n.trim(), vars: [{ k: "baseUrl", v: "http://localhost:3000" }] });
  store(P.envs, all);
  Services.prefs.setIntPref(P.env, all.length - 1);
  paintEnvs(); kvSet("env", all.at(-1).vars);
});
$("env-del").addEventListener("click", () => {
  const all = envs(), i = +$("env2").value;
  if (!confirm(`Delete the environment "${all[i].name}"?`)) return;
  all.splice(i, 1); store(P.envs, all);
  Services.prefs.setIntPref(P.env, 0);
  paintEnvs(); kvSet("env", envs()[0].vars || []);
});
$("env-close").addEventListener("click", () => $("dlg-env").close());

document.addEventListener("keydown", e => {
  if (e.ctrlKey && e.key === "Enter") send(e);
  else if (e.ctrlKey && (e.key === "s" || e.key === "S")) { e.preventDefault(); save(); }
});

/* ---------- start ---------- */
for (const id of ["params", "headers", "form", "env"]) kv[id] = [];
for (const id of ["params", "headers", "form"]) kvPaint(id);
paintEnvs(); paintColls(); paintHistory();
setBtype("none"); authUI();
// v1.7.5: a request handed over by the Network inspector ("Open in API Studio")
try {
  const pending = Services.prefs.getStringPref("comix.api.pending", "");
  if (pending) { Services.prefs.clearUserPref("comix.api.pending"); restore(JSON.parse(pending)); }
} catch (e) { console.error("API Studio pending request:", e); }
const pre = new URLSearchParams(location.search).get("url");
if (pre) { $("url").value = pre; urlToParams(); }
if (new URLSearchParams(location.search).get("send") === "1") send(); // used for screenshots
$("url").focus();

/* v1.7.6: method colour + wrap toggle */
function paintMethod() { $("method").dataset.m = $("method").value.toLowerCase(); }
$("method").addEventListener("change", paintMethod);
paintMethod();
const _restoreMethod = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
Object.defineProperty($("method"), "value", { get() { return _restoreMethod.get.call(this); },
  set(v) { _restoreMethod.set.call(this, v); paintMethod(); } });
$("wrap").addEventListener("click", () => {
  const off = document.body.classList.toggle("nowrap");
  $("wrap").setAttribute("aria-pressed", String(!off));
  try { Services.prefs.setBoolPref("comix.api.nowrap", off); } catch {}
});
try { if (Services.prefs.getBoolPref("comix.api.nowrap", false)) { document.body.classList.add("nowrap"); $("wrap").setAttribute("aria-pressed", "false"); } } catch {}
