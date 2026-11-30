/* about:comix-tools — runs with chrome privileges. Developed by rotexit (rotexit.com) */
"use strict";
const $ = id => document.getElementById(id);
const copy = s => Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(s);
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };

/* ---------- tabs (#hash) ---------- */
const PANELS = ["report", "json", "regex", "play", "fake", "localhost", "diff", "styles", "cookies", "annotate"];
function showPanel() {
  let id = location.hash.slice(1);
  if (!PANELS.includes(id)) id = "report";
  if (id === "play") { location.href = "about:comix-play"; return; } // the playground runs in its own sandboxed page
  for (const p of PANELS) { const s = $(p); if (s) s.hidden = p !== id; }
  for (const a of document.querySelectorAll(".tabs a")) a.setAttribute("aria-selected", String(a.hash === "#" + id));
  if (id === "localhost" && !scanned) scan();
  if (id === "report") paintReport();
  if (id === "styles") paintStyles();
  if (id === "annotate") loadShot();
  if (id === "cookies" && $("c-host").value) loadCookies();
}
addEventListener("hashchange", showPanel);

/* ---------- Page report ---------- */
function paintReport() {
  let r = null;
  try { r = ChromeUtils.importESModule("chrome://browser/content/comix/ComixDev.sys.mjs").ComixDev.lastReport; } catch {}
  $("report-empty").hidden = !!r;
  $("report-body").hidden = !r;
  if (!r) return;
  const s = r.seo;
  $("r-url").textContent = s.url;
  $("r-url").href = s.url;
  $("r-when").textContent = "· " + new Date(r.when).toLocaleTimeString();
  const st = r.stats;
  $("r-stats").replaceChildren(...[
    [st.requests, "Requests"], [st.transferKB + " KB", "Transferred"], [st.domNodes, "DOM elements"],
    [st.scripts, "Scripts"], [st.images, "Images"], [st.domReadyMs != null ? st.domReadyMs + " ms" : "–", "DOM ready"],
    [st.loadMs != null ? st.loadMs + " ms" : "–", "Fully loaded"],
  ].map(([v, l]) => el("div", { className: "stat" }, el("b", { textContent: String(v) }), el("span", { textContent: l }))));
  $("r-tech").replaceChildren(...(r.tech.length ? r.tech.map(t => el("li", {}, t.name, el("small", { textContent: t.kind })))
    : [el("li", { className: "none", textContent: "Nothing we know of — maybe plain HTML." })]));
  // search + share previews
  $("r-serp-url").textContent = s.host + new URL(s.url).pathname.replace(/\/$/, "").replace(/\//g, " › ");
  $("r-serp-title").textContent = s.title ? (s.title.length > 60 ? s.title.slice(0, 58) + "…" : s.title) : "(no title)";
  $("r-serp-desc").textContent = s.description ? (s.description.length > 160 ? s.description.slice(0, 157) + "…" : s.description) : "(no description — search engines will pick text from the page)";
  $("r-og-site").textContent = s.og.site || s.host;
  $("r-og-title").textContent = s.og.title || s.title || "(no og:title)";
  $("r-og-desc").textContent = s.og.description || s.description || "";
  const img = $("r-og-img");
  img.hidden = !/^https?:/.test(s.og.image);
  if (!img.hidden) img.src = s.og.image;

  const checks = [];
  const c = (level, text) => checks.push({ level, text });
  if (!s.title) c("error", "No <title>.");
  else if (s.titleLen < 15 || s.titleLen > 60) c("warn", `Title is ${s.titleLen} characters (best 15–60).`);
  else c("ok", `Title is ${s.titleLen} characters.`);
  if (!s.description) c("error", "No meta description.");
  else if (s.descLen < 50 || s.descLen > 160) c("warn", `Description is ${s.descLen} characters (best 50–160).`);
  else c("ok", `Description is ${s.descLen} characters.`);
  c(s.h1.length === 1 ? "ok" : "warn", s.h1.length ? `${s.h1.length} h1: “${s.h1[0]}”` : "No h1 heading.");
  c(s.canonical ? "ok" : "warn", s.canonical ? `Canonical: ${s.canonical}` : "No canonical link.");
  c(s.lang ? "ok" : "warn", s.lang ? `Language: ${s.lang}` : "No lang on <html>.");
  c(s.viewport ? "ok" : "error", s.viewport ? "Has a mobile viewport tag." : "No viewport tag — the page won't fit phones.");
  c(s.og.title && s.og.image ? "ok" : "warn", s.og.title && s.og.image ? "Open Graph title and image for sharing." : "Missing og:title or og:image — shared links look plain.");
  c(s.twitter ? "ok" : "info", s.twitter ? `Twitter/X card: ${s.twitter}` : "No twitter:card tag.");
  c(s.favicon ? "ok" : "warn", s.favicon ? "Has a favicon." : "No favicon link.");
  if (/noindex/i.test(s.robots)) c("warn", `robots: ${s.robots} — search engines will skip this page.`);
  c(/^https:/.test(s.url) ? "ok" : "warn", /^https:/.test(s.url) ? "Served over HTTPS." : "Not HTTPS.");
  $("r-seo").replaceChildren(...checks.map(paintCheck));

  const a11y = r.issues.length ? r.issues : [{ level: "ok", text: "No common problems found.", examples: [] }];
  $("r-a11y").replaceChildren(...a11y.map(i => paintCheck({ level: i.level, text: i.count > 1 ? `${i.text} (${i.count})` : i.text, examples: i.examples })));
}
function paintCheck(ch) {
  const body = el("div", {}, ch.text);
  if (ch.examples?.length) body.append(el("span", { className: "ex", textContent: ch.examples.join("  ·  ") }));
  return el("li", {}, el("span", { className: "dot " + ch.level, title: ch.level }), body);
}

/* ---------- JSON ---------- */
function jsonDo(fn) {
  const t = $("j-in").value.trim();
  if (!t) return;
  try {
    $("j-in").value = fn(JSON.parse(t));
    $("j-status").textContent = "Valid JSON ✓";
    $("j-status").className = "status ok";
  } catch (e) {
    let msg = e.message;
    const m = /line (\d+) column (\d+)/.exec(msg);
    if (m) msg = `Line ${m[1]}, column ${m[2]}: ${msg.replace(/^JSON\.parse: /, "").replace(/ (in JSON )?at (position|line).*$/, "")}`;
    $("j-status").textContent = msg;
    $("j-status").className = "status bad";
  }
}
const sortKeys = v => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === "object"
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])])) : v;
$("j-format").onclick = () => jsonDo(v => JSON.stringify(v, null, 2));
$("j-min").onclick = () => jsonDo(v => JSON.stringify(v));
$("j-sort").onclick = () => jsonDo(v => JSON.stringify(sortKeys(v), null, 2));
$("j-copy").onclick = () => { copy($("j-in").value); $("j-status").textContent = "Copied"; $("j-status").className = "status"; };

/* ---------- Regex ---------- */
function regexRun() {
  const out = $("r-out");
  out.textContent = "";
  let re;
  try {
    const flags = $("r-flags").value.replace(/[^dgimsuvy]/g, "");
    re = new RegExp($("r-re").value, flags.includes("g") ? flags : flags + "g");
  } catch (e) {
    $("r-status").textContent = e.message;
    $("r-status").className = "status bad";
    return null;
  }
  const text = $("r-text").value;
  if (!$("r-re").value) { $("r-status").textContent = ""; return re; }
  let last = 0, n = 0, groups = [];
  for (const m of text.matchAll(re)) {
    if (m[0] === "" ) { if (++n > 2000) break; continue; }
    out.append(text.slice(last, m.index), el("mark", { className: n % 2 ? "alt" : "", textContent: m[0] }));
    last = m.index + m[0].length;
    if (m.length > 1 || m.groups) groups.push(m);
    if (++n > 2000) break;
  }
  out.append(text.slice(last));
  $("r-status").textContent = `${n} match${n === 1 ? "" : "es"}` +
    (groups.length ? ` · groups: ${groups.slice(0, 3).map(m => JSON.stringify(m.groups ?? m.slice(1))).join(" ")}` : "");
  $("r-status").className = "status ok";
  return re;
}
for (const id of ["r-re", "r-flags", "r-text"]) $(id).addEventListener("input", regexRun);
$("r-do").onclick = () => { const re = regexRun(); if (re) { $("r-text").value = $("r-text").value.replace(re, $("r-rep").value); regexRun(); } };

/* ---------- Fake data (roadmap 63) ---------- */
const pick = a => a[Math.floor(Math.random() * a.length)];
const num = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const NAMES = {
  bd: {
    first: ["Rahim", "Karim", "Ayesha", "Fatema", "Nusrat", "Tanvir", "Sakib", "Mehedi", "Sumaiya", "Rafi", "Nabila", "Arif", "Jannat", "Imran", "Farhan", "Sadia", "Tasnim", "Rakib", "Mim", "Shuvo", "Riya", "Anik", "Priya", "Sourav"],
    last: ["Hossain", "Rahman", "Islam", "Ahmed", "Akter", "Khan", "Chowdhury", "Uddin", "Sarker", "Das", "Roy", "Begum", "Mia", "Haque", "Biswas", "Talukder"],
    cities: ["Dhaka", "Chattogram", "Sylhet", "Rajshahi", "Khulna", "Barishal", "Rangpur", "Mymensingh", "Cumilla", "Gazipur"],
    streets: ["Road 12, Dhanmondi", "Mirpur 10", "Gulshan Avenue", "Agrabad", "Zindabazar", "Shaheb Bazar", "Uttara Sector 7", "Banani Road 11"],
    phone: () => `+8801${pick(["3", "4", "5", "6", "7", "8", "9"])}${String(num(0, 99999999)).padStart(8, "0")}`,
    domain: ["gmail.com", "yahoo.com", "outlook.com", "example.com.bd"],
    country: "Bangladesh", zip: () => String(num(1000, 9499)),
  },
  en: {
    first: ["Alex", "Sam", "Jordan", "Taylor", "Morgan", "Casey", "Jamie", "Riley", "Avery", "Quinn", "Emma", "Liam", "Olivia", "Noah", "Ava", "Mia"],
    last: ["Smith", "Johnson", "Brown", "Taylor", "Wilson", "Clark", "Lewis", "Walker", "Hall", "Young", "King", "Wright"],
    cities: ["London", "Manchester", "New York", "Toronto", "Sydney", "Dublin", "Austin", "Seattle"],
    streets: ["12 High Street", "48 Park Lane", "7 Oak Avenue", "221 Baker Street", "90 River Road"],
    phone: () => `+1 555 ${String(num(100, 999))} ${String(num(1000, 9999))}`,
    domain: ["example.com", "mail.test", "example.org"],
    country: "", zip: () => String(num(10000, 99999)),
  },
};
const FIELDS = {
  id: (i) => i + 1,
  uuid: () => crypto.randomUUID(),
  name: (i, p) => p.name,
  email: (i, p) => `${p.first}.${p.last}${num(1, 99)}@${pick(p.L.domain)}`.toLowerCase(),
  phone: (i, p) => p.L.phone(),
  city: (i, p) => pick(p.L.cities),
  address: (i, p) => `${pick(p.L.streets)}, ${pick(p.L.cities)} ${p.L.zip()}`,
  company: (i, p) => `${pick(p.L.last)} ${pick(["Tech", "Traders", "Solutions", "Foods", "Textiles", "Studio", "Labs"])}`,
  age: () => num(18, 70),
  birthday: () => new Date(num(1960, 2006), num(0, 11), num(1, 28)).toISOString().slice(0, 10),
  password: () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%"[b % 61]).join(""),
  price: () => Number((Math.random() * 5000 + 10).toFixed(2)),
  active: () => Math.random() > 0.3,
  createdAt: () => new Date(Date.now() - num(0, 3e10)).toISOString(),
  bio: () => pick(["Loves coffee and code.", "Football fan and part-time traveller.", "Building things for the web.", "Reads a book every week.", "Learning something new every day."]),
};
const DEFAULT_ON = new Set(["id", "name", "email", "phone", "city", "createdAt"]);
$("f-fields").append(...Object.keys(FIELDS).map(k => el("label", {}, el("input", { type: "checkbox", value: k, checked: DEFAULT_ON.has(k) }), k)));
function fakeRows() {
  const L = NAMES[$("f-loc").value];
  const keys = [...document.querySelectorAll("#f-fields input:checked")].map(i => i.value);
  const n = Math.min(500, Math.max(1, Number($("f-n").value) || 10));
  return { keys, rows: Array.from({ length: n }, (_, i) => {
    const first = pick(L.first), last = pick(L.last);
    const p = { first, last, name: `${first} ${last}`, L };
    return Object.fromEntries(keys.map(k => [k, FIELDS[k](i, p)]));
  }) };
}
function fakeOut() {
  const { keys, rows } = fakeRows();
  const fmt = $("f-fmt").value;
  const q = v => typeof v === "string" ? `'${v.replace(/'/g, "''")}'` : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : String(v);
  const csv = v => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  $("f-out").value = fmt === "json" ? JSON.stringify(rows, null, 2)
    : fmt === "csv" ? [keys.join(","), ...rows.map(r => keys.map(k => csv(r[k])).join(","))].join("\n")
    : rows.map(r => `INSERT INTO users (${keys.join(", ")}) VALUES (${keys.map(k => q(r[k])).join(", ")});`).join("\n");
}
$("f-gen").onclick = fakeOut;
$("f-copy").onclick = () => copy($("f-out").value);
fakeOut();

/* ---------- Localhost dashboard (roadmap 33) ---------- */
const PORTS = { 3000: "React / Next / Node", 3001: "Node", 4200: "Angular", 4321: "Astro", 5000: "Flask / .NET", 5173: "Vite",
  5174: "Vite", 5500: "Live Server", 8000: "Django / Laravel / PHP", 8001: "Dev server", 8080: "Vue CLI / Tomcat", 8081: "Dev server",
  8888: "Jupyter", 9000: "PHP / Dev server", 4000: "Jekyll / Phoenix", 1313: "Hugo", 8787: "Wrangler", 6006: "Storybook", 19006: "Expo" };
let scanned = false;
async function probe(port) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 1200);
  try {
    const res = await fetch(`http://localhost:${port}/`, { signal: ctl.signal, redirect: "follow", cache: "no-store" });
    let title = "";
    try {
      const text = (await res.text()).slice(0, 20000);
      title = (/<title[^>]*>([^<]*)<\/title>/i.exec(text)?.[1] || "").trim();
    } catch {}
    return { port, status: res.status, title, server: res.headers.get("server") || res.headers.get("x-powered-by") || "" };
  } catch { return null; } finally { clearTimeout(t); }
}
async function scan() {
  scanned = true;
  const extra = $("l-extra").value.split(/[\s,]+/).map(Number).filter(p => p > 0 && p < 65536);
  const ports = [...new Set([...Object.keys(PORTS).map(Number), ...extra])];
  $("l-status").textContent = `Checking ${ports.length} ports…`;
  const found = (await Promise.all(ports.map(probe))).filter(Boolean).sort((a, b) => a.port - b.port);
  $("l-status").textContent = `${found.length} running`;
  $("l-list").replaceChildren(...(found.length ? found.map(s => el("li", {},
    el("span", { className: "port", textContent: ":" + s.port }),
    el("span", { className: "title", textContent: s.title || "(no title)" }),
    el("span", { className: "kind", textContent: [s.server, PORTS[s.port], "HTTP " + s.status].filter(Boolean).join(" · ") }),
    el("button", { textContent: "Open", onclick: () => window.open(`http://localhost:${s.port}/`) }),
  )) : [el("li", { className: "none", textContent: "No dev servers found. Start one (npm run dev, php artisan serve…) and press Scan again." })]));
}
$("l-scan").onclick = scan;

/* ---------- Diff ---------- */
function diffLines(a, b) {
  const A = a.split("\n"), B = b.split("\n");
  if (A.length * B.length > 4e6) return null;
  const m = A.length, n = B.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--)
    dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (A[i] === B[j]) { out.push(["s", A[i]]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push(["d", A[i++]]);
    else out.push(["a", B[j++]]);
  }
  while (i < m) out.push(["d", A[i++]]);
  while (j < n) out.push(["a", B[j++]]);
  return out;
}
$("d-run").onclick = () => {
  const d = diffLines($("d-a").value, $("d-b").value);
  if (!d) { $("d-status").textContent = "Too long to compare (max about 2000 lines each)."; return; }
  const add = d.filter(x => x[0] === "a").length, del = d.filter(x => x[0] === "d").length;
  $("d-status").textContent = add || del ? `+${add} added, −${del} removed` : "The texts are the same.";
  $("d-out").replaceChildren(...d.map(([k, t]) => el("div", { className: k, textContent: (k === "a" ? "+ " : k === "d" ? "− " : "  ") + t })));
};

/* ---------- Site CSS (roadmap 61) ---------- */
const STYLES = "comix.userstyles";
const readStyles = () => { try { return JSON.parse(Services.prefs.getStringPref(STYLES, "{}")) || {}; } catch { return {}; } };
const cleanHost = h => h.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/:].*$/, "").replace(/^www\./, "");
function paintStyles() {
  const all = readStyles();
  $("s-hosts").replaceChildren(...Object.keys(all).map(h => el("option", { value: h })));
  const h = cleanHost($("s-host").value);
  $("s-css").value = all[h] || "";
}
$("s-host").addEventListener("change", paintStyles);
$("s-save").onclick = () => {
  const h = cleanHost($("s-host").value);
  if (!h) { $("s-host").focus(); return; }
  const all = readStyles();
  if ($("s-css").value.trim()) all[h] = $("s-css").value; else delete all[h];
  Services.prefs.setStringPref(STYLES, JSON.stringify(all));
  $("s-status").textContent = `Saved for ${h}. Reload its tabs to see it.`;
  paintStyles();
};
$("s-del").onclick = () => {
  const h = cleanHost($("s-host").value);
  const all = readStyles();
  delete all[h];
  Services.prefs.setStringPref(STYLES, JSON.stringify(all));
  $("s-status").textContent = `Removed the CSS for ${h}.`;
  paintStyles();
};

/* ---------- Cookies (roadmap 37) ---------- */
function loadCookies() {
  const host = cleanHost($("c-host").value);
  const body = $("c-list");
  body.textContent = "";
  if (!host) return;
  let list = [];
  try { list = Services.cookies.getCookiesFromHost(host, {}); } catch (e) { $("c-status").textContent = e.message; return; }
  // also the base domain's cookies (".example.com") when a subdomain was typed
  try {
    const base = Services.eTLD.getBaseDomainFromHost(host);
    if (base !== host) list = list.concat(Services.cookies.getCookiesFromHost(base, {}));
  } catch {}
  const seen = new Set();
  list = list.filter(c => { const k = c.host + c.path + c.name; if (seen.has(k)) return false; seen.add(k); return true; });
  $("c-status").textContent = `${list.length} cookie${list.length === 1 ? "" : "s"}`;
  for (const c of list) {
    const exp = c.isSession ? "Session" : new Date(c.expiry * (c.expiry > 1e11 ? 1 : 1000)).toLocaleString();
    const flags = [c.isSecure && "Secure", c.isHttpOnly && "HttpOnly", ["None", "Lax", "Strict"][c.sameSite] && "SameSite=" + ["None", "Lax", "Strict"][c.sameSite]].filter(Boolean).join(" ");
    const val = el("td", { className: "val", title: c.value, textContent: c.value.length > 80 ? c.value.slice(0, 80) + "…" : c.value });
    const btns = el("td", {},
      el("button", { textContent: "Copy", onclick: () => copy(c.value) }),
      el("button", { textContent: "Delete", onclick: () => { Services.cookies.remove(c.host, c.name, c.path, c.originAttributes || {}); loadCookies(); } }));
    body.append(el("tr", {}, el("td", { className: "name", textContent: c.name }), val, el("td", { textContent: c.host }),
      el("td", { textContent: c.path }), el("td", { textContent: exp }), el("td", { textContent: flags }), btns));
  }
}
$("c-load").onclick = loadCookies;
$("c-host").addEventListener("keydown", e => { if (e.key === "Enter") loadCookies(); });
$("c-clear").onclick = () => {
  const host = cleanHost($("c-host").value);
  if (!host) return;
  try {
    const base = Services.eTLD.getBaseDomainFromHost(host);
    Services.cookies.removeCookiesFromExactHost(host, "{}");
    for (const c of Services.cookies.getCookiesFromHost(base, {})) Services.cookies.remove(c.host, c.name, c.path, c.originAttributes || {});
  } catch (e) { console.error("Comix cookies:", e); }
  loadCookies();
};

/* ---------- Screenshot & draw (roadmap 24) ---------- */
const A = { tool: "pen", color: "#E5484D", shapes: [], drawing: null, img: null, shotUrl: "", title: "" };
const COLORS = ["#E5484D", "#F5A524", "#30A46C", "#3E63DD", "#8E4EC6", "#111111", "#FFFFFF"];
const acv = $("a-canvas"), actx = acv.getContext("2d");
$("a-colors").replaceChildren(...COLORS.map(c => {
  const b = el("button", { className: "swatch" + (c === A.color ? " on" : ""), title: c });
  b.onclick = () => {
    A.color = c;
    for (const x of document.querySelectorAll(".swatch")) x.classList.toggle("on", x === b);
  };
  b.style.background = c;
  return b;
}));
for (const b of document.querySelectorAll(".annot-tools [data-tool]")) {
  b.onclick = () => { A.tool = b.dataset.tool; for (const x of document.querySelectorAll(".annot-tools [data-tool]")) x.classList.toggle("on", x === b); };
}
function loadShot() {
  let shot = null;
  try { shot = ChromeUtils.importESModule("chrome://browser/content/comix/ComixDev.sys.mjs").ComixDev.lastShot; } catch {}
  $("a-empty").hidden = !!shot;
  $("a-body").hidden = !shot;
  if (!shot || shot.url === A.shotUrl) return;
  A.shotUrl = shot.url;
  A.title = shot.title;
  A.shapes = [];
  const img = new Image();
  img.onload = () => { A.img = img; acv.width = img.naturalWidth; acv.height = img.naturalHeight; redraw(); };
  img.src = shot.url;
}
const pos = e => { const r = acv.getBoundingClientRect(); return { x: (e.clientX - r.left) * acv.width / r.width, y: (e.clientY - r.top) * acv.height / r.height }; };
const lineW = () => Math.max(3, Math.round(acv.width / 400));
function drawShape(s) {
  actx.save();
  actx.strokeStyle = actx.fillStyle = s.color;
  actx.lineCap = actx.lineJoin = "round";
  const w = lineW();
  if (s.tool === "pen" || s.tool === "mark") {
    actx.lineWidth = s.tool === "mark" ? w * 6 : w;
    if (s.tool === "mark") actx.globalAlpha = 0.35;
    actx.beginPath();
    s.pts.forEach((p, i) => (i ? actx.lineTo(p.x, p.y) : actx.moveTo(p.x, p.y)));
    actx.stroke();
  } else if (s.tool === "rect") {
    actx.lineWidth = w;
    actx.strokeRect(s.a.x, s.a.y, s.b.x - s.a.x, s.b.y - s.a.y);
  } else if (s.tool === "arrow") {
    actx.lineWidth = w;
    const ang = Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x), head = w * 5;
    actx.beginPath(); actx.moveTo(s.a.x, s.a.y); actx.lineTo(s.b.x, s.b.y); actx.stroke();
    actx.beginPath();
    actx.moveTo(s.b.x, s.b.y);
    actx.lineTo(s.b.x - head * Math.cos(ang - 0.45), s.b.y - head * Math.sin(ang - 0.45));
    actx.lineTo(s.b.x - head * Math.cos(ang + 0.45), s.b.y - head * Math.sin(ang + 0.45));
    actx.closePath(); actx.fill();
  } else if (s.tool === "text") {
    actx.font = `600 ${w * 7}px system-ui, Segoe UI, sans-serif`;
    actx.textBaseline = "top";
    actx.lineWidth = w;
    actx.strokeStyle = s.color === "#FFFFFF" ? "#111111" : "#FFFFFF";
    actx.strokeText(s.text, s.a.x, s.a.y);
    actx.fillText(s.text, s.a.x, s.a.y);
  } else if (s.tool === "blur") {
    // pixelate the box so text in it can't be read
    const x = Math.min(s.a.x, s.b.x), y = Math.min(s.a.y, s.b.y), bw = Math.abs(s.b.x - s.a.x), bh = Math.abs(s.b.y - s.a.y);
    if (bw > 2 && bh > 2) {
      const cell = Math.max(8, Math.round(acv.width / 120));
      const small = document.createElement("canvas");
      small.width = Math.max(1, Math.round(bw / cell));
      small.height = Math.max(1, Math.round(bh / cell));
      small.getContext("2d").drawImage(acv, x, y, bw, bh, 0, 0, small.width, small.height);
      actx.imageSmoothingEnabled = false;
      actx.drawImage(small, 0, 0, small.width, small.height, x, y, bw, bh);
    }
  }
  actx.restore();
}
function redraw() {
  if (!A.img) return;
  actx.drawImage(A.img, 0, 0);
  for (const s of A.shapes) drawShape(s);
  if (A.drawing) drawShape(A.drawing);
}
acv.addEventListener("pointerdown", e => {
  if (!A.img) return;
  const p = pos(e);
  if (A.tool === "text") {
    const text = prompt("Text to add:");
    if (text) { A.shapes.push({ tool: "text", color: A.color, a: p, text }); redraw(); }
    return;
  }
  try { acv.setPointerCapture(e.pointerId); } catch {}
  A.drawing = { tool: A.tool, color: A.color, a: p, b: p, pts: [p] };
});
acv.addEventListener("pointermove", e => {
  if (!A.drawing) return;
  const p = pos(e);
  A.drawing.b = p;
  A.drawing.pts.push(p);
  redraw();
});
const finishShape = () => { if (A.drawing) { A.shapes.push(A.drawing); A.drawing = null; redraw(); } };
acv.addEventListener("pointerup", finishShape);
acv.addEventListener("pointercancel", finishShape);
$("a-undo").onclick = () => { A.shapes.pop(); redraw(); };
addEventListener("keydown", e => {
  if (e.ctrlKey && e.key.toLowerCase() === "z" && !$("annotate").hidden) { e.preventDefault(); A.shapes.pop(); redraw(); }
});
$("a-copy").onclick = async () => {
  try {
    const blob = await new Promise(r => acv.toBlob(r, "image/png"));
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    $("a-status").textContent = "Copied — paste it into a chat or document.";
  } catch (e) { $("a-status").textContent = "Couldn't copy: " + e.message; }
};
$("a-save").onclick = () => {
  const a = document.createElement("a");
  const safe = (A.title || "screenshot").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 60) || "screenshot";
  a.download = `${safe} ${new Date().toISOString().slice(0, 10)}.png`;
  a.href = acv.toDataURL("image/png");
  a.click();
  $("a-status").textContent = "Saved to your Downloads folder.";
};

// about:comix-tools?host=example.com#styles opens a tool for that site
{
  const qh = new URLSearchParams(location.search).get("host");
  if (qh) { $("s-host").value = qh; $("c-host").value = qh; }
}

showPanel();
