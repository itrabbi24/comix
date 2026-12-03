/* Comix Bookmarks (about:comix-bookmarks, v1.7.6). Developed by rotexit (rotexit.com)
 * Privileged page on top of the engine's Places bookmarks: folders, search, drag to
 * sort or move into a folder, site icons (page-icon:), list/grid (pref
 * comix.bookmarks.view), add/edit/delete with Undo, import (migration wizard) and
 * HTML export, bookmarks bar visibility (browser.toolbars.bookmarks.visibility). */
"use strict";

const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
const BM = PlacesUtils.bookmarks;
const $ = id => document.getElementById(id);
const ROOTS = [
  [BM.toolbarGuid, "Bookmarks bar", "★"],
  [BM.menuGuid, "Bookmarks menu", "☰"],
  [BM.unfiledGuid, "Other bookmarks", "📁"],
  [BM.mobileGuid, "Mobile bookmarks", "📱"],
];
const ROOT_NAME = Object.fromEntries(ROOTS.map(r => [r[0], r[1]]));
const win = () => window.browsingContext.topChromeWindow;

let tree = null;          // full tree from promiseBookmarksTree
let byGuid = new Map();   // guid -> node (+ .parent)
let current = BM.toolbarGuid;
let dragGuid = null;

/* ---------- data ---------- */
async function load() {
  tree = await PlacesUtils.promiseBookmarksTree(BM.rootGuid);
  byGuid = new Map();
  const walk = (n, parent) => { n.parent = parent; byGuid.set(n.guid, n); (n.children || []).forEach(c => walk(c, n)); };
  walk(tree, null);
  if (!byGuid.has(current)) current = BM.toolbarGuid;
  render();
}
const isFolder = n => n.type === PlacesUtils.TYPE_X_MOZ_PLACE_CONTAINER;
const isLink = n => n.type === PlacesUtils.TYPE_X_MOZ_PLACE && n.uri && !n.uri.startsWith("place:");
const countLinks = n => (n.children || []).reduce((s, c) => s + (isLink(c) ? 1 : isFolder(c) ? countLinks(c) : 0), 0);
const title = n => ROOT_NAME[n.guid] || n.title || (n.uri ? n.uri.replace(/^https?:\/\/(www\.)?/, "") : "Untitled");
function pathOf(n) { const p = []; for (let x = n; x && x.guid !== BM.rootGuid; x = x.parent) p.unshift(x); return p; }
function host(u) { try { return new URL(u).host.replace(/^www\./, ""); } catch { return u; } }

/* ---------- render ---------- */
function render() {
  $("total").textContent = `${countLinks(tree)} bookmarks`;
  renderFolders();
  renderCrumbs();
  renderList();
}

function renderFolders() {
  const box = $("folders");
  box.textContent = "";
  const add = (n, depth) => {
    if (n.guid === BM.mobileGuid && !countLinks(n)) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "folder" + (n.guid === current ? " on" : "");
    b.style.paddingInlineStart = 10 + depth * 14 + "px";
    const root = ROOTS.find(r => r[0] === n.guid);
    b.innerHTML = `<span class="ic"></span><span class="t"></span><i></i>`;
    b.querySelector(".ic").textContent = root ? root[2] : "📁";
    b.querySelector(".t").textContent = title(n);
    b.querySelector("i").textContent = countLinks(n) || "";
    b.addEventListener("click", () => { current = n.guid; $("q").value = ""; render(); });
    dropTarget(b, () => ({ parentGuid: n.guid, index: BM.DEFAULT_INDEX }), n.guid);
    box.append(b);
    (n.children || []).filter(isFolder).forEach(c => add(c, depth + 1));
  };
  for (const [g] of ROOTS) if (byGuid.has(g)) add(byGuid.get(g), 0);
}

function renderCrumbs() {
  const box = $("crumbs");
  box.textContent = "";
  if ($("q").value.trim()) { box.textContent = "Search results"; return; }
  pathOf(byGuid.get(current)).forEach((n, i, a) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = title(n);
    b.addEventListener("click", () => { current = n.guid; render(); });
    box.append(b);
    if (i < a.length - 1) { const s = document.createElement("span"); s.className = "sep"; s.textContent = "›"; box.append(s); }
  });
}

function renderList() {
  const q = $("q").value.trim().toLowerCase();
  let items;
  if (q) {
    items = [...byGuid.values()].filter(n => isLink(n) && (title(n).toLowerCase().includes(q) || n.uri.toLowerCase().includes(q)));
  } else {
    items = (byGuid.get(current).children || []).filter(n => isFolder(n) || isLink(n));
  }
  const ul = $("list");
  ul.textContent = "";
  for (const n of items) ul.append(row(n, !!q));
  $("empty").hidden = items.length > 0;
  $("empty-text").textContent = q ? "No bookmarks match your search." : "This folder is empty.";
}

function row(n, showWhere) {
  const li = document.createElement("li");
  li.className = "row";
  li.tabIndex = 0;
  li.draggable = !showWhere;
  // built with DOM calls: privileged pages strip <button> from innerHTML
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const txt = el("span", "txt"); txt.append(el("b"), el("small"));
  const acts = el("span", "acts");
  for (const [c, t] of [["open", "Open"], ["edit", "Edit"], ["del", "Delete"]]) { const b = el("button", c, t); b.type = "button"; acts.append(b); }
  li.append(el("span", "fav"), txt, el("span", "where"), acts);
  const fav = li.querySelector(".fav");
  if (isFolder(n)) {
    fav.textContent = "📁";
    li.querySelector("b").textContent = title(n);
    li.querySelector("small").textContent = `${countLinks(n)} bookmarks`;
    li.querySelector(".open").textContent = "Open all";
  } else {
    const img = document.createElement("img");
    img.alt = ""; img.src = "page-icon:" + n.uri;
    img.addEventListener("error", () => { img.remove(); fav.textContent = "🌐"; }, { once: true });
    fav.append(img);
    li.querySelector("b").textContent = n.title || host(n.uri);
    li.querySelector("small").textContent = n.uri.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    li.title = n.uri;
  }
  if (showWhere) li.querySelector(".where").textContent = title(n.parent);

  const open = e => {
    if (isFolder(n)) { current = n.guid; $("q").value = ""; render(); return; }
    win().openTrustedLinkIn(n.uri, e?.ctrlKey || e?.button === 1 ? "tabshifted" : "tab");
  };
  li.addEventListener("dblclick", open);
  li.addEventListener("auxclick", e => { if (e.button === 1 && isLink(n)) open(e); });
  li.addEventListener("keydown", e => { if (e.key === "Enter") open(e); if (e.key === "Delete") del(n); });
  li.querySelector(".open").addEventListener("click", e => {
    if (isFolder(n)) (n.children || []).filter(isLink).forEach(c => win().openTrustedLinkIn(c.uri, "tab", { inBackground: true }));
    else open(e);
  });
  li.querySelector(".edit").addEventListener("click", () => edit(n));
  li.querySelector(".del").addEventListener("click", () => del(n));

  if (!showWhere) {
    li.addEventListener("dragstart", e => { dragGuid = n.guid; li.classList.add("dragging"); e.dataTransfer.effectAllowed = "move";
      if (n.uri) e.dataTransfer.setData("text/uri-list", n.uri); e.dataTransfer.setData("text/plain", n.uri || title(n)); });
    li.addEventListener("dragend", () => { dragGuid = null; li.classList.remove("dragging"); });
    // drop on a folder row = move into it; on a link row = place before it
    dropTarget(li, () => isFolder(n) ? { parentGuid: n.guid, index: BM.DEFAULT_INDEX } : { parentGuid: n.parent.guid, index: n.index },
      n.guid, isFolder(n) ? "over-in" : "over");
  }
  return li;
}

function dropTarget(el, where, selfGuid, cls = "drop") {
  el.addEventListener("dragover", e => {
    if (!dragGuid || dragGuid === selfGuid || isInside(selfGuid, dragGuid)) return;
    e.preventDefault(); el.classList.add(cls);
  });
  el.addEventListener("dragleave", () => el.classList.remove(cls));
  el.addEventListener("drop", async e => {
    e.preventDefault(); el.classList.remove(cls);
    if (!dragGuid) return;
    const w = where();
    try { await BM.update({ guid: dragGuid, ...w }); } catch (err) { console.error(err); }
  });
}
// true if `guid` is `ancestor` or sits inside it (can't drop a folder into itself)
function isInside(guid, ancestor) { for (let x = byGuid.get(guid); x; x = x.parent) if (x.guid === ancestor) return true; return false; }

/* ---------- add / edit / delete ---------- */
function folderOptions(sel, skip) {
  sel.textContent = "";
  const add = (n, depth) => {
    if (skip && isInside(n.guid, skip)) return;
    const o = document.createElement("option");
    o.value = n.guid; o.textContent = "  ".repeat(depth) + title(n);
    sel.append(o);
    (n.children || []).filter(isFolder).forEach(c => add(c, depth + 1));
  };
  for (const [g] of ROOTS) if (byGuid.has(g) && (g !== BM.mobileGuid || countLinks(byGuid.get(g)))) add(byGuid.get(g), 0);
}

function openDialog({ heading, name, url, parent, folder, skip }) {
  $("dlg-title").textContent = heading;
  $("f-title").value = name || "";
  $("f-url").value = url || "";
  $("f-url-l").hidden = folder;
  folderOptions($("f-parent"), skip);
  $("f-parent").value = parent;
  $("dlg").showModal();
  (folder || url ? $("f-title") : $("f-url")).focus();
  return new Promise(res => {
    const done = ok => { $("dlg").close(); $("dlg-ok").onclick = $("dlg-cancel").onclick = null;
      res(ok ? { title: $("f-title").value.trim(), url: $("f-url").value.trim(), parentGuid: $("f-parent").value } : null); };
    $("dlg-ok").onclick = e => { e.preventDefault(); if (!folder && !fixUrl($("f-url").value)) { $("f-url").focus(); return; } done(true); };
    $("dlg-cancel").onclick = () => done(false);
    $("dlg").oncancel = () => done(false);
  });
}
function fixUrl(u) {
  u = u.trim(); if (!u) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = "https://" + u;
  try { return new URL(u).href; } catch { return null; }
}

async function addBookmark() {
  const r = await openDialog({ heading: "Add bookmark", parent: current });
  if (r) await BM.insert({ parentGuid: r.parentGuid, url: fixUrl(r.url), title: r.title || host(fixUrl(r.url)) });
}
async function addFolder() {
  const r = await openDialog({ heading: "New folder", name: "New folder", parent: current, folder: true });
  if (r) { const f = await BM.insert({ parentGuid: r.parentGuid, type: BM.TYPE_FOLDER, title: r.title || "New folder" }); current = f.guid; }
}
async function edit(n) {
  const folder = isFolder(n);
  const r = await openDialog({ heading: folder ? "Edit folder" : "Edit bookmark", name: n.title, url: n.uri, parent: n.parent.guid, folder, skip: folder ? n.guid : null });
  if (!r) return;
  const ch = { guid: n.guid, title: r.title };
  if (!folder) ch.url = fixUrl(r.url);
  await BM.update(ch);
  if (r.parentGuid !== n.parent.guid) await BM.update({ guid: n.guid, parentGuid: r.parentGuid, index: BM.DEFAULT_INDEX });
}

let undoTree = null;
async function del(n) {
  if (byGuid.has(n.guid) && ROOT_NAME[n.guid]) return;
  undoTree = { parentGuid: n.parent.guid, index: n.index, node: n };
  await BM.remove(n.guid);
  toast(isFolder(n) ? `Deleted folder “${title(n)}”` : "Bookmark deleted", true);
}
async function undo() {
  if (!undoTree) return;
  const { parentGuid, index, node } = undoTree; undoTree = null;
  const conv = c => isFolder(c) ? { type: BM.TYPE_FOLDER, title: c.title, children: (c.children || []).map(conv).filter(Boolean) }
    : isLink(c) ? { url: c.uri, title: c.title } : null;
  const item = conv(node);
  if (isFolder(node)) {
    const f = await BM.insert({ parentGuid, index, type: BM.TYPE_FOLDER, title: node.title });
    if (item.children.length) await BM.insertTree({ guid: f.guid, children: item.children });
  } else await BM.insert({ parentGuid, index, url: node.uri, title: node.title });
  toast("Restored");
}

let toastTimer;
function toast(text, canUndo = false) {
  $("toast-text").textContent = text;
  $("toast-undo").hidden = !canUndo;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), canUndo ? 6000 : 2200);
}

/* ---------- import / export / bar ---------- */
async function doImport() {
  try {
    const { MigrationUtils } = ChromeUtils.importESModule("resource:///modules/MigrationUtils.sys.mjs");
    MigrationUtils.showMigrationWizard(win(), {});
  } catch (e) { console.error(e); win().PlacesCommandHook.showPlacesOrganizer("AllBookmarks"); }
}
async function doExport() {
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(window.browsingContext, "Export bookmarks", Ci.nsIFilePicker.modeSave);
  fp.appendFilters(Ci.nsIFilePicker.filterHTML);
  fp.defaultString = "comix-bookmarks.html";
  const rv = await new Promise(r => fp.open(r));
  if (rv === Ci.nsIFilePicker.returnCancel) return;
  const { BookmarkHTMLUtils } = ChromeUtils.importESModule("resource://gre/modules/BookmarkHTMLUtils.sys.mjs");
  const n = await BookmarkHTMLUtils.exportToFile(fp.file.path);
  toast(`Exported ${n ?? ""} bookmarks`.replace("  ", " "));
}
const BAR = "browser.toolbars.bookmarks.visibility";
$("barvis").value = Services.prefs.getCharPref(BAR, "newtab");
$("barvis").addEventListener("change", () => Services.prefs.setCharPref(BAR, $("barvis").value));

/* ---------- view + events ---------- */
function setView(grid) {
  document.body.classList.toggle("grid", grid);
  $("v-grid").classList.toggle("on", grid); $("v-list").classList.toggle("on", !grid);
  Services.prefs.setCharPref("comix.bookmarks.view", grid ? "grid" : "list");
}
setView(Services.prefs.getCharPref("comix.bookmarks.view", "list") === "grid");
$("v-list").addEventListener("click", () => setView(false));
$("v-grid").addEventListener("click", () => setView(true));
$("q").addEventListener("input", () => { renderCrumbs(); renderList(); });
$("add").addEventListener("click", addBookmark);
$("new-folder").addEventListener("click", addFolder);
$("import").addEventListener("click", doImport);
$("export").addEventListener("click", doExport);
$("toast-undo").addEventListener("click", undo);
document.addEventListener("keydown", e => {
  if ((e.ctrlKey && e.key === "f") || (e.key === "/" && document.activeElement.tagName !== "INPUT")) { e.preventDefault(); $("q").focus(); }
});

// refresh when bookmarks change anywhere (star button, other windows, sync…)
let pending = null;
const EVENTS = ["bookmark-added", "bookmark-removed", "bookmark-moved", "bookmark-title-changed", "bookmark-url-changed"];
const onChange = () => { clearTimeout(pending); pending = setTimeout(() => load().catch(console.error), 120); };
PlacesUtils.observers.addListener(EVENTS, onChange);
window.addEventListener("unload", () => PlacesUtils.observers.removeListener(EVENTS, onChange));

load().catch(e => { console.error("Comix bookmarks:", e); $("empty").hidden = false; $("empty-text").textContent = "Could not load bookmarks: " + (e?.message || e); });
