/* Comi Run — the Comix offline game. Developed by rotexit (rotexit.com)
 * Comi the comet looks for the lost signal. Hold Space / ↑ / mouse / touch to rise,
 * let go to drift down. Rocks and old satellites end the run; stars give +10;
 * a signal icon gives a short shield. Every 500 points the game gets faster and
 * the sky gets darker. Flat shapes, calm colours, no gradients. */
"use strict";

const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
// v1.7.5: the game fills the window (user: "bigger, full screen"). The world is 420 units tall;
// its width follows the window shape, so a wide screen shows more sky ahead.
(() => {
  const availW = Math.max(320, innerWidth - 48), availH = Math.max(240, innerHeight - 150);
  const h = 420, w = Math.round(Math.min(2.6, Math.max(1.4, availW / availH)) * h);
  cv.width = w; cv.height = h;
})();
const W = cv.width, H = cv.height;
const $ = id => document.getElementById(id);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const SKY = ["#2B2452", "#241E48", "#1D183D", "#161231", "#100D25", "#0B091B"];
const COL = {
  comi: "#FFB45C", comiDark: "#E8913A", face: "#2B1D10", trail: "#FFD9A8",
  rock: "#8C84A8", rockDark: "#6C6588", sat: "#C9C4DD", panel: "#5B8DEF",
  star: "#FFD45C", signal: "#5FD3A0", shield: "#7FE3B8", dot: "#E9E5FF",
};

const store = {
  get best() { try { return Number(localStorage.getItem("comi-run-best")) || 0; } catch { return 0; } },
  set best(v) { try { localStorage.setItem("comi-run-best", String(v)); } catch {} },
};

let state, holding = false, last = 0, raf = 0;

function reset() {
  state = {
    mode: "ready",            // ready | play | over
    y: H / 2, vy: 0, t: 0,
    speed: 260, dist: 0, stars: 0, level: 0,
    shieldUntil: 0,
    things: [],               // {type, x, y, r, vx?, bob?, spin?, taken?}
    spawnIn: 0.8, starIn: 1.4, powerIn: 9,
    bgFar: Array.from({ length: 50 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.2 + 0.4 })),
    bgNear: Array.from({ length: 18 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 1 })),
    trail: [],
  };
  $("best").textContent = store.best;
  paintScore();
}

const score = () => Math.floor(state.dist / 10) + state.stars * 10;
function paintScore() { $("score").textContent = score(); }

function overlay(title, text) {
  $("ov-title").textContent = title;
  $("ov-text").textContent = text;
  $("overlay").hidden = !title;
}

function start() {
  if (state.mode === "play") return;
  if (state.mode === "over") reset();
  state.mode = "play";
  overlay("", "");
  last = performance.now();
}

/* ---------- input ---------- */
const down = () => { holding = true; if (state.mode !== "play") start(); };
const up = () => { holding = false; };
addEventListener("keydown", e => {
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); if (!e.repeat) down(); }
});
addEventListener("keyup", e => { if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") up(); });
cv.addEventListener("pointerdown", e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} down(); });
cv.addEventListener("pointerup", up);
cv.addEventListener("pointercancel", up);
addEventListener("blur", () => { holding = false; });

/* ---------- spawning ---------- */
function spawnObstacle() {
  const sat = state.level >= 1 && Math.random() < 0.3;
  if (sat) state.things.push({ type: "sat", x: W + 40, y: 50 + Math.random() * (H - 100), r: 20, bob: Math.random() * 6, spin: 0 });
  else {
    const r = 16 + Math.random() * 18;
    const pts = Array.from({ length: 8 }, (_, i) => ({ a: i / 8 * Math.PI * 2, k: 0.78 + Math.random() * 0.3 }));
    state.things.push({ type: "rock", x: W + r, y: r + Math.random() * (H - 2 * r), r, pts, spin: Math.random() * 6, vs: (Math.random() - 0.5) * 1.2 });
  }
}
function spawnStar() { state.things.push({ type: "star", x: W + 20, y: 30 + Math.random() * (H - 60), r: 11, spin: 0 }); }
function spawnPower() { state.things.push({ type: "signal", x: W + 20, y: 40 + Math.random() * (H - 80), r: 13 }); }

/* ---------- update ---------- */
const COMI_X = 170, COMI_R = 15;
function update(dt) {
  const s = state;
  s.t += dt;
  if (s.mode !== "play") {
    s.y = H / 2 + Math.sin(s.t * 2) * 10;   // gentle float on the start screen
    return;
  }
  // physics: hold to rise, let go to drift down
  s.vy += (holding ? -1500 : 1100) * dt;
  s.vy = Math.max(-380, Math.min(380, s.vy));
  s.y += s.vy * dt;
  if (s.y < COMI_R) { s.y = COMI_R; s.vy = 0; }
  if (s.y > H - COMI_R) { s.y = H - COMI_R; s.vy = 0; }

  s.dist += s.speed * dt;
  const lvl = Math.floor(score() / 500);
  if (lvl !== s.level) { s.level = lvl; s.speed = 260 + Math.min(lvl, 8) * 34; }

  if ((s.spawnIn -= dt) <= 0) { spawnObstacle(); s.spawnIn = Math.max(0.42, 1.05 - s.level * 0.07) * (0.7 + Math.random() * 0.6); }
  if ((s.starIn -= dt) <= 0) { spawnStar(); s.starIn = 0.9 + Math.random() * 1.4; }
  if ((s.powerIn -= dt) <= 0) { spawnPower(); s.powerIn = 12 + Math.random() * 8; }

  for (const b of s.bgFar) { b.x -= s.speed * 0.12 * dt; if (b.x < 0) { b.x += W; b.y = Math.random() * H; } }
  for (const b of s.bgNear) { b.x -= s.speed * 0.3 * dt; if (b.x < 0) { b.x += W; b.y = Math.random() * H; } }

  const shielded = s.t < s.shieldUntil;
  for (const o of s.things) {
    o.x -= s.speed * dt;
    if (o.spin !== undefined) o.spin += (o.vs || 1) * dt;
    const oy = o.type === "sat" ? o.y + Math.sin(s.t * 2 + o.bob) * 14 : o.y;
    const d = Math.hypot(o.x - COMI_X, oy - s.y);
    if (o.taken) continue;
    if (o.type === "star" && d < o.r + COMI_R) { o.taken = true; s.stars++; }
    else if (o.type === "signal" && d < o.r + COMI_R) { o.taken = true; s.shieldUntil = s.t + 5; }
    else if ((o.type === "rock" || o.type === "sat") && d < o.r * 0.82 + COMI_R * 0.8) {
      if (shielded) { o.taken = true; s.shieldUntil = s.t; }   // the shield breaks the rock and is used up
      else return gameOver();
    }
  }
  s.things = s.things.filter(o => o.x > -60 && !o.taken);

  s.trail.unshift({ y: s.y });
  if (s.trail.length > 14) s.trail.pop();
  paintScore();
}

function gameOver() {
  const s = state;
  s.mode = "over";
  holding = false;
  const sc = score();
  const best = store.best;
  if (sc > best) store.best = sc;
  $("best").textContent = Math.max(sc, best);
  overlay(sc > best && best > 0 ? "New best score!" : "Comi bumped into something", `Score ${sc} — press Space or click to fly again`);
}

/* ---------- drawing ---------- */
function circle(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }

function drawComi(x, y) {
  const s = state;
  // trail: a row of soft dots (flat, no gradient)
  for (let i = s.trail.length - 1; i > 0; i--) {
    const k = 1 - i / s.trail.length;
    ctx.globalAlpha = k * 0.55;
    circle(x - i * 7, s.trail[i].y, COMI_R * (0.35 + k * 0.5), COL.trail);
  }
  ctx.globalAlpha = 1;
  if (s.t < s.shieldUntil) {
    ctx.beginPath(); ctx.arc(x, y, COMI_R + 9, 0, Math.PI * 2);
    ctx.strokeStyle = COL.shield; ctx.lineWidth = 3;
    ctx.globalAlpha = 0.6 + Math.sin(s.t * 10) * 0.25; ctx.stroke(); ctx.globalAlpha = 1;
  }
  circle(x, y, COMI_R, COL.comi);
  circle(x + 4, y + 4, COMI_R * 0.55, COL.comiDark);
  circle(x, y, COMI_R * 0.82, COL.comi);
  // face: eyes look up when rising, down when falling
  const look = Math.max(-2, Math.min(2, s.vy / 150));
  circle(x + 3, y - 3 + look, 2.4, COL.face);
  circle(x + 10, y - 3 + look, 2.4, COL.face);
  ctx.beginPath(); ctx.arc(x + 7, y + 3, 4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = COL.face; ctx.lineWidth = 1.8; ctx.stroke();
}

function drawRock(o) {
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.spin);
  ctx.beginPath();
  o.pts.forEach((p, i) => { const px = Math.cos(p.a) * o.r * p.k, py = Math.sin(p.a) * o.r * p.k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
  ctx.closePath(); ctx.fillStyle = COL.rock; ctx.fill();
  circle(-o.r * 0.25, -o.r * 0.2, o.r * 0.2, COL.rockDark);
  circle(o.r * 0.3, o.r * 0.25, o.r * 0.13, COL.rockDark);
  ctx.restore();
}

function drawSat(o) {
  const y = o.y + Math.sin(state.t * 2 + o.bob) * 14;
  ctx.save(); ctx.translate(o.x, y); ctx.rotate(Math.sin(state.t + o.bob) * 0.25);
  ctx.fillStyle = COL.panel;
  ctx.fillRect(-30, -7, 16, 14); ctx.fillRect(14, -7, 16, 14);
  ctx.fillStyle = COL.sat;
  ctx.fillRect(-14, -2, 28, 4);
  ctx.beginPath(); ctx.roundRect(-9, -10, 18, 20, 4); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -18); ctx.strokeStyle = COL.sat; ctx.lineWidth = 2; ctx.stroke();
  circle(0, -19, 2.5, COL.sat);
  ctx.restore();
}

function drawStar(o) {
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(reduceMotion ? 0 : state.t * 1.5);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? o.r * 0.45 : o.r, a = -Math.PI / 2 + i * Math.PI / 5;
    i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fillStyle = COL.star; ctx.fill(); ctx.restore();
}

function drawSignal(o) {
  circle(o.x, o.y, o.r + 4, "rgba(95, 211, 160, 0.18)");
  ctx.strokeStyle = COL.signal; ctx.lineWidth = 3; ctx.lineCap = "round";
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath(); ctx.arc(o.x, o.y + 7, i * 5, -Math.PI * 0.78, -Math.PI * 0.22); ctx.stroke();
  }
  circle(o.x, o.y + 7, 2.6, COL.signal);
}

function draw() {
  const s = state;
  ctx.fillStyle = SKY[Math.min(s.level, SKY.length - 1)];
  ctx.fillRect(0, 0, W, H);
  for (const b of s.bgFar) { ctx.globalAlpha = 0.45; circle(b.x, b.y, b.r, COL.dot); }
  for (const b of s.bgNear) { ctx.globalAlpha = 0.75; circle(b.x, b.y, b.r, COL.dot); }
  ctx.globalAlpha = 1;
  // a calm planet in the corner
  circle(W - 90, H + 40, 120, "rgba(143, 130, 255, 0.16)");
  circle(W - 130, H - 30, 18, "rgba(143, 130, 255, 0.14)");
  for (const o of s.things) {
    if (o.taken) continue;
    if (o.type === "rock") drawRock(o);
    else if (o.type === "sat") drawSat(o);
    else if (o.type === "star") drawStar(o);
    else if (o.type === "signal") drawSignal(o);
  }
  drawComi(COMI_X, s.y);
  if (s.mode === "play" && s.level > 0) {
    ctx.fillStyle = "rgba(233, 229, 255, 0.55)";
    ctx.font = "600 13px system-ui, Segoe UI, sans-serif";
    ctx.fillText(`Level ${s.level + 1}`, 16, 24);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  update(dt);
  draw();
  raf = requestAnimationFrame(frame);
}

/* ---------- the internet came back ---------- */
function onlineBar() {
  if (!navigator.onLine) return;
  $("online").hidden = false;
}
addEventListener("online", onlineBar);
$("go-back").addEventListener("click", e => {
  e.preventDefault();
  if (window.COMIX_INLINE) return location.reload(); // v1.7.7: game runs inside the error page → reload loads the site
  if (history.length > 1) history.back(); else location.href = "about:home";
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.mode === "play") { holding = false; }
});

reset();
overlay("Ready?", "Press Space or click to start");
last = performance.now();
raf = requestAnimationFrame(frame);

// v1.7.7: opened from the offline page with Space → start flying straight away
// (also when it runs inline on the error page: window.COMIX_INLINE)
if (window.COMIX_INLINE || new URLSearchParams(location.search).get("autostart") === "1") setTimeout(() => { if (state.mode !== "play") start(); }, 350);
