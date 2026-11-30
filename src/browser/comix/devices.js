/* about:comix-devices — site preview in device frames (roadmap 70).
 * Developed by rotexit (rotexit.com). about:comix-devices?url=<address>
 * Each device is a real iframe at the device's CSS size, scaled down to fit. */
"use strict";

const DEVICES = [
  { id: "iphone", name: "iPhone 15", w: 393, h: 852, kind: "phone" },
  { id: "pixel", name: "Pixel 8", w: 412, h: 915, kind: "phone" },
  { id: "galaxy", name: "Galaxy S24", w: 360, h: 780, kind: "phone" },
  { id: "ipad", name: "iPad Air", w: 820, h: 1180, kind: "tablet" },
  { id: "laptop", name: "Laptop", w: 1366, h: 768, kind: "laptop" },
];
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let url = params.get("url") || "";
let chosen = new Set((params.get("d") || "iphone,ipad,laptop").split(","));
let land = false;

function save() {
  const q = new URLSearchParams({ url, d: [...chosen].join(",") });
  history.replaceState(null, "", "about:comix-devices?" + q);
}

function draw() {
  const stage = $("stage");
  stage.textContent = "";
  if (!/^(https?|file):/i.test(url)) {
    const p = document.createElement("p");
    p.textContent = "Type an address above (for example http://localhost:3000) and press Preview.";
    stage.append(p);
    return;
  }
  const scale = $("scale").value / 100;
  for (const d of DEVICES.filter(x => chosen.has(x.id))) {
    const w = land && d.kind !== "laptop" ? d.h : d.w;
    const h = land && d.kind !== "laptop" ? d.w : d.h;
    const s = d.kind === "laptop" ? scale * 0.62 : d.kind === "tablet" ? scale * 0.62 : scale;
    const box = document.createElement("div");
    box.className = "dev";
    const frame = document.createElement("div");
    frame.className = `frame ${d.kind}${land ? " land" : ""}`;
    const screen = document.createElement("div");
    screen.className = "screen";
    screen.style.width = Math.round(w * s) + "px";
    screen.style.height = Math.round(h * s) + "px";
    const f = document.createElement("iframe");
    f.width = w; f.height = h;
    f.style.transform = `scale(${s})`;
    f.src = url;
    f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups");
    screen.append(f);
    if (d.kind === "phone") { const n = document.createElement("div"); n.className = "notch"; frame.append(n); }
    frame.append(screen);
    const cap = document.createElement("div");
    cap.className = "cap";
    cap.textContent = `${d.name} · ${w}×${h}`;
    box.append(frame, cap);
    stage.append(box);
  }
}

for (const d of DEVICES) {
  const b = document.createElement("button");
  b.textContent = d.name;
  b.classList.toggle("on", chosen.has(d.id));
  b.addEventListener("click", () => {
    chosen.has(d.id) ? chosen.delete(d.id) : chosen.add(d.id);
    b.classList.toggle("on", chosen.has(d.id));
    save(); draw();
  });
  $("devices").append(b);
}
$("url").value = url;
$("go").addEventListener("submit", e => {
  e.preventDefault();
  let v = $("url").value.trim();
  if (v && !/^[a-z]+:/i.test(v)) v = (/^(localhost|127\.|\d+\.\d+\.\d+\.\d+)/.test(v) ? "http://" : "https://") + v;
  url = v; $("url").value = v; save(); draw();
});
$("rotate").addEventListener("click", () => { land = !land; $("rotate").classList.toggle("on", land); draw(); });
$("scale").addEventListener("input", draw);
$("reload").addEventListener("click", draw);
draw();
