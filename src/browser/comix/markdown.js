/* about:comix-md — Markdown preview (roadmap 65). Developed by Rotexit (rotexit.com)
 * about:comix-md?file=<absolute path>. Reads the file with IOUtils, renders it
 * GitHub-style and re-renders when the file changes (checks once a second).
 * Everything from the file is HTML-escaped: raw HTML in Markdown is shown as
 * text, never run, because this page has browser privileges. */
"use strict";

const $ = id => document.getElementById(id);
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
let filePath = new URLSearchParams(location.search).get("file") || "";
let lastMod = 0;
let lastText = "";

function safeUrl(u) {
  u = u.trim();
  if (/^(https?:|mailto:|#)/i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ""; // javascript:, data:, chrome:… not allowed
  // relative link → next to the .md file
  try { return PathUtils.toFileURI(PathUtils.joinRelative(PathUtils.parent(filePath), u.split("#")[0])) + (u.includes("#") ? "#" + u.split("#")[1] : ""); }
  catch { return ""; }
}

function inline(s) {
  // code spans first, protected from other rules
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(`<code>${esc(c)}</code>`); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, alt, src) => {
    const u = safeUrl(src.replace(/&amp;/g, "&"));
    return u ? `<img alt="${alt}" src="${esc(u)}">` : alt;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, text, href) => {
    const u = safeUrl(href.replace(/&amp;/g, "&"));
    return u ? `<a href="${esc(u)}">${text}</a>` : text;
  });
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, pre, u) => `${pre}<a href="${u}">${u}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (_, a, b) => `<strong>${a || b}</strong>`);
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>").replace(/(^|\W)_([^_\s][^_]*)_(?=\W|$)/g, "$1<em>$2</em>");
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[i]);
}

function render(md) {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;
  const isBlank = l => !l.trim();
  while (i < lines.length) {
    let l = lines[i];
    if (isBlank(l)) { i++; continue; }
    // fenced code
    let m = /^\s*(```|~~~)\s*([\w+-]*)/.exec(l);
    if (m) {
      const fence = m[1], lang = m[2];
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code${lang ? ` class="lang-${esc(lang)}"` : ""}>${esc(buf.join("\n"))}</code></pre>`);
      continue;
    }
    // heading
    m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l);
    if (m) {
      const id = m[2].toLowerCase().replace(/[^\wঀ-৿ -]/g, "").trim().replace(/\s+/g, "-");
      out.push(`<h${m[1].length} id="${esc(id)}">${inline(m[2])}</h${m[1].length}>`);
      i++; continue;
    }
    // hr
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
    // blockquote
    if (/^\s*>/.test(l)) {
      const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push(`<blockquote>${render(buf.join("\n"))}</blockquote>`);
      continue;
    }
    // table
    if (l.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      const cells = r => r.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
      const head = cells(l);
      const align = cells(lines[i + 1]).map(c => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : ""));
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes("|") && !isBlank(lines[i])) rows.push(cells(lines[i++]));
      const td = (tag, c, k) => `<${tag}${align[k] ? ` style="text-align:${align[k]}"` : ""}>${inline(c)}</${tag}>`;
      out.push(`<table><thead><tr>${head.map((c, k) => td("th", c, k)).join("")}</tr></thead><tbody>` +
        rows.map(r => `<tr>${r.map((c, k) => td("td", c, k)).join("")}</tr>`).join("") + "</tbody></table>");
      continue;
    }
    // lists (one level per indent step of 2+ spaces)
    m = /^(\s*)([-*+]|\d+[.)])\s+/.exec(l);
    if (m) {
      const items = [];
      while (i < lines.length) {
        const lm = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
        if (lm) { items.push({ indent: lm[1].length, ordered: /\d/.test(lm[2]), text: lm[3] }); i++; continue; }
        if (!isBlank(lines[i]) && /^\s{2,}/.test(lines[i]) && items.length) { items[items.length - 1].text += " " + lines[i].trim(); i++; continue; }
        break;
      }
      const build = (start, indent) => {
        const ordered = items[start].ordered;
        let html = ordered ? "<ol>" : "<ul>", k = start;
        while (k < items.length && items[k].indent >= indent) {
          const it = items[k];
          if (it.indent > indent) { const [sub, next] = build(k, it.indent); html = html.replace(/<\/li>$/, sub + "</li>"); k = next; continue; }
          const task = /^\[( |x|X)\]\s+(.*)$/.exec(it.text);
          html += task ? `<li class="task"><input type="checkbox" disabled${task[1] !== " " ? " checked" : ""}>${inline(task[2])}</li>`
            : `<li>${inline(it.text)}</li>`;
          k++;
        }
        return [html + (ordered ? "</ol>" : "</ul>"), k];
      };
      let k = 0;
      while (k < items.length) { const [html, next] = build(k, items[k].indent); out.push(html); k = next; }
      continue;
    }
    // paragraph
    const buf = [];
    while (i < lines.length && !isBlank(lines[i]) && !/^(\s*(```|~~~|#{1,6}\s|>|[-*+]\s|\d+[.)]\s))/.test(lines[i])) buf.push(lines[i++]);
    if (!buf.length) buf.push(lines[i++]);
    out.push(`<p>${buf.map(inline).join("<br>")}</p>`);
  }
  return out.join("\n");
}

async function load(force = false) {
  if (!filePath) return;
  try {
    const st = await IOUtils.stat(filePath);
    if (!force && st.lastModified === lastMod) return;
    lastMod = st.lastModified;
    lastText = await IOUtils.readUTF8(filePath);
    const y = scrollY;
    $("doc").innerHTML = render(lastText);
    $("src").textContent = lastText;
    scrollTo(0, y);
    document.title = PathUtils.filename(filePath) + " — Markdown";
    $("file").textContent = filePath;
    $("live").hidden = false;
  } catch (e) {
    $("doc").textContent = "Couldn't read " + filePath + ": " + e.message;
    $("live").hidden = true;
  }
}

$("open").addEventListener("click", async () => {
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(window.browsingContext, "Open Markdown file", Ci.nsIFilePicker.modeOpen);
  fp.appendFilter("Markdown", "*.md;*.markdown;*.mdown");
  fp.appendFilters(Ci.nsIFilePicker.filterAll);
  const r = await new Promise(res => fp.open(res));
  if (r !== Ci.nsIFilePicker.returnOK) return;
  filePath = fp.file.path;
  history.replaceState(null, "", "about:comix-md?file=" + encodeURIComponent(filePath));
  load(true);
});
$("raw").addEventListener("click", () => {
  const showSrc = $("src").hidden;
  $("src").hidden = !showSrc;
  $("doc").hidden = showSrc;
  $("raw").textContent = showSrc ? "Show preview" : "Show source";
});
$("live").hidden = true;
load(true);
setInterval(load, 1000);
