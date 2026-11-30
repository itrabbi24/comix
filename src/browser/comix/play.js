/* about:comix-play — Developed by Rotexit (rotexit.com) */
"use strict";
const $ = id => document.getElementById(id);
const code = $("p-code"), out = $("p-out");
try { const saved = localStorage.getItem("comix-play-code"); if (saved) code.value = saved; } catch {}

function show(v, seen = new WeakSet(), depth = 0) {
  if (typeof v === "string") return depth ? JSON.stringify(v) : v;
  if (typeof v === "function") return `ƒ ${v.name || "anonymous"}()`;
  if (typeof v === "bigint") return v + "n";
  if (typeof v === "symbol") return v.toString();
  if (v instanceof Error) return `${v.name}: ${v.message}`;
  if (v === null || typeof v !== "object") return String(v);
  if (seen.has(v)) return "[circular]";
  seen.add(v);
  if (depth > 4) return Array.isArray(v) ? "[…]" : "{…}";
  if (v instanceof Map) return `Map(${v.size}) {${[...v].slice(0, 50).map(([k, x]) => `${show(k, seen, depth + 1)} => ${show(x, seen, depth + 1)}`).join(", ")}}`;
  if (v instanceof Set) return `Set(${v.size}) {${[...v].slice(0, 50).map(x => show(x, seen, depth + 1)).join(", ")}}`;
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return `[${v.slice(0, 100).map(x => show(x, seen, depth + 1)).join(", ")}${v.length > 100 ? ", …" : ""}]`;
  if (v instanceof Node) return `<${v.nodeName.toLowerCase()}>`;
  const keys = Object.keys(v);
  return `{${keys.slice(0, 50).map(k => `${k}: ${show(v[k], seen, depth + 1)}`).join(", ")}${keys.length > 50 ? ", …" : ""}}`;
}
function line(kind, text) {
  const d = document.createElement("div");
  d.className = kind;
  d.textContent = text;
  out.append(d);
}
function table(rows) {
  if (!rows || typeof rows !== "object") return line("log", show(rows));
  const list = Array.isArray(rows) ? rows : Object.values(rows);
  const cols = [...new Set(list.flatMap(r => (r && typeof r === "object" ? Object.keys(r) : ["value"])))];
  const w = cols.map(c => Math.max(c.length, ...list.map(r => show(r && typeof r === "object" ? r[c] : r, undefined, 1).length)));
  const fmt = cells => cells.map((x, i) => String(x).padEnd(Math.min(w[i], 30))).join(" │ ");
  line("log", [fmt(cols), w.map(n => "─".repeat(Math.min(n, 30))).join("─┼─"),
    ...list.map(r => fmt(cols.map(c => show(r && typeof r === "object" ? r[c] : r, undefined, 1))))].join("\n"));
}
const fakeConsole = {
  log: (...a) => line("log", a.map(x => show(x)).join(" ")),
  info: (...a) => line("log", a.map(x => show(x)).join(" ")),
  debug: (...a) => line("log", a.map(x => show(x)).join(" ")),
  warn: (...a) => line("warn", "⚠ " + a.map(x => show(x)).join(" ")),
  error: (...a) => line("error", "✖ " + a.map(x => show(x)).join(" ")),
  table,
  clear: () => { out.textContent = ""; },
};

async function run() {
  try { localStorage.setItem("comix-play-code", code.value); } catch {}
  out.textContent = "";
  const t0 = performance.now();
  try {
    // Without await: eval, so the last expression is shown like in a console.
    // With await: runs as an async function body (use return to show a value).
    const src = code.value;
    const fn = /\bawait\b/.test(src)
      ? new Function("console", `return (async () => {
${src}
})();`)
      : new Function("console", `return eval(${JSON.stringify(src)});`);
    const result = await fn(fakeConsole);
    if (result !== undefined) line("result", "← " + show(result));
  } catch (e) {
    line("error", "✖ " + (e?.name ? `${e.name}: ${e.message}` : show(e)));
  }
  $("p-time").textContent = `Ran in ${(performance.now() - t0).toFixed(1)} ms`;
}
$("p-run").onclick = run;
$("p-clear").onclick = () => { out.textContent = ""; };
$("p-copy").onclick = () => navigator.clipboard?.writeText(code.value);
code.addEventListener("keydown", e => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
  if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); code.setRangeText("  ", code.selectionStart, code.selectionEnd, "end"); }
});
