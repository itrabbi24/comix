/* Comix additions to the network error page (about:neterror). Developed by rotexit (rotexit.com)
 * Loaded from aboutNetError.mjs by a one-line patch in scripts/apply.ps1.
 * When the page could not load because there is no connection, shows a small card with
 * the Comi illustration and a button for the offline game, Comi Run (about:comix-game). */

const OFFLINE = new Set(["netOffline", "dnsNotFound", "connectionFailure", "netTimeout", "netReset",
  "netInterrupt", "proxyConnectFailure", "proxyResolveFailure"]);

function errorCode() {
  try { return new URLSearchParams(document.documentURI.split("?")[1] || "").get("e") || ""; } catch { return ""; }
}

function show() {
  if (document.getElementById("comix-offline-game")) return;
  const code = errorCode();
  if (!OFFLINE.has(code) && navigator.onLine) return;
  const bn = (document.documentElement.lang || navigator.language || "").startsWith("bn");
  const box = document.createElement("aside");
  box.id = "comix-offline-game";
  const img = document.createElement("img");
  img.src = "chrome://browser/content/comix/comix-offline.svg";
  img.alt = "";
  const text = document.createElement("div");
  const h = document.createElement("strong");
  h.textContent = bn ? "ইন্টারনেট নেই?" : "No internet?";
  const p = document.createElement("span");
  p.textContent = bn ? "অপেক্ষার সময় Comi Run খেলুন।" : "Play Comi Run while you wait.";
  text.append(h, p);
  const a = document.createElement("a");
  a.href = "about:comix-game";
  a.className = "comix-play";
  a.textContent = bn ? "খেলুন" : "Play";
  box.append(img, text, a);
  document.body.append(box);
}

/* v1.7.5: a full-page "No internet" screen (user: show something nice with our illustration
 * and offer the game). The small corner card above (show) is kept but no longer used. */
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "text" ? (e.textContent = v) : e.setAttribute(k, v);
  e.append(...kids);
  return e;
}
// v1.7.7: autostart=1 makes Comi Run start flying at once (no extra click)
const GAME = "about:comix-game?autostart=1";

/* v1.7.7 fix: the error page lives in the site's (webIsolated) process and may not load
 * about:comix-game ("Illegal load attempt … from webIsolated"), so Space and the Play link did
 * nothing. Like Chrome's dino, the game now runs INSIDE the error page: build game.html's
 * markup here and load game.css + game.js from chrome://. */
function playInline() {
  if (document.getElementById("comix-game-layer")) return;
  const bn = (document.documentElement.lang || navigator.language || "").startsWith("bn");
  const layer = el("div", { id: "comix-game-layer" },
    el("main", {},
      el("header", {},
        el("h1", { text: "Comi Run" }),
        el("p", { class: "hint" }, bn ? "উপরে উড়তে " : "Hold ", el("kbd", { text: "Space" }), bn ? " চেপে ধরুন · বের হতে " : " to fly up · ", el("kbd", { text: "Esc" }), bn ? "" : " to leave")),
      el("div", { class: "stage" },
        el("canvas", { id: "game", width: "960", height: "360", "aria-label": "Comi Run" }),
        el("div", { class: "overlay", id: "overlay" }, el("p", { class: "big", id: "ov-title", text: "Ready?" }), el("p", { id: "ov-text" })),
        el("div", { class: "online", id: "online", hidden: "" }, bn ? "ইন্টারনেট ফিরে এসেছে। " : "The internet is back. ",
          el("a", { href: "#", id: "go-back", text: bn ? "পেজটা খুলুন" : "Open the page" }))),
      el("div", { class: "scores" }, el("span", {}, "Score ", el("b", { id: "score", text: "0" })), el("span", {}, "Best ", el("b", { id: "best", text: "0" })))));
  document.head.append(el("link", { rel: "stylesheet", href: "chrome://browser/content/comix/game.css" }));
  document.documentElement.classList.add("comix-playing");
  document.body.append(layer);
  window.COMIX_INLINE = true;
  const sc = document.createElement("script");
  sc.src = "chrome://browser/content/comix/game.js";
  document.body.append(sc);
  addEventListener("keydown", e => { if (e.key === "Escape") location.reload(); });
}
function showHero() {
  try { return showHeroInner(); } finally { document.documentElement.classList.add("comix-ready"); }
}
function showHeroInner() {
  if (document.getElementById("comix-offline-hero")) return;
  const code = errorCode();
  if (!OFFLINE.has(code) && navigator.onLine) return;
  const bn = (document.documentElement.lang || navigator.language || "").startsWith("bn");
  const T = bn ? {
    title: "ইন্টারনেট সংযোগ নেই", sub: "Comi সিগন্যাল খুঁজছে… এই পেজটা এখন খোলা যাচ্ছে না।",
    tips: ["Wi-Fi বা কেবল ঠিকমতো লাগানো আছে কিনা দেখুন", "রাউটারটা একবার বন্ধ করে আবার চালু করুন", "Airplane mode বন্ধ আছে কিনা দেখুন"],
    retry: "আবার চেষ্টা করুন", play: "Comi Run খেলুন", key: "খেলতে Space চাপুন", wait: "অপেক্ষার সময় একটু খেলে নিন — ইন্টারনেট ফিরলে পেজটা নিজেই খুলবে।",
  } : {
    title: "You're offline", sub: "Comi is looking for the signal… this page can't load right now.",
    tips: ["Check that Wi-Fi is on or the cable is plugged in", "Restart your router", "Make sure Airplane mode is off"],
    retry: "Try again", play: "Play Comi Run", key: "Press Space to play", wait: "Play while you wait — the page opens by itself when you're back online.",
  };
  // online but the site can't be reached (typo, site down): say that instead of "offline"
  if (navigator.onLine && code !== "netOffline") Object.assign(T, bn ? {
    title: "সাইটটা খোলা যাচ্ছে না", sub: "ঠিকানাটা ভুল হতে পারে, অথবা সাইটটা এখন বন্ধ।",
    tips: ["ঠিকানার বানান ঠিক আছে কিনা দেখুন", "কিছুক্ষণ পরে আবার চেষ্টা করুন", "অন্য সাইট খুলছে কিনা দেখুন"],
  } : {
    title: "Can't reach this site", sub: "The address may be wrong, or the site is down right now.",
    tips: ["Check the spelling of the address", "Try again in a few minutes", "See if other sites open"],
  });
  const host = (() => { try { return new URL(new URLSearchParams(document.documentURI.split("?")[1]).get("u")).host; } catch { return ""; } })();
  const retry = el("button", { class: "ch-retry", text: T.retry });
  retry.addEventListener("click", () => location.reload());
  /* v1.7.7 layout (user: "eta kono design holo"): Chrome-style left-aligned column —
   * small Comi icon, title, one line of text, "Try:" list, buttons; the old centred
   * hero with the big illustration is kept below, commented out. */
  const play = el("a", { class: "ch-play", href: GAME }, el("span", { text: T.play }), el("kbd", { text: "Space" }));
  play.addEventListener("click", e => { e.preventDefault(); playInline(); });
  retry.classList.add("ch-primary");
  const hero = el("main", { id: "comix-offline-hero", class: "cx-v2" },
    el("img", { class: "ch-icon", src: "chrome://browser/content/comix/comix-mascot.svg", alt: "" }),
    el("h1", { text: T.title }),
    el("p", { class: "ch-sub", text: T.sub }),
    host ? el("p", { class: "ch-host", text: host }) : "",
    el("p", { class: "ch-try", text: bn ? "চেষ্টা করে দেখুন:" : "Try:" }),
    el("ul", {}, ...T.tips.map(t => el("li", { text: t }))),
    el("div", { class: "ch-actions" }, retry, play),
    el("p", { class: "ch-wait", text: T.wait }));
  /* v1.7.5–v1.7.7a centred hero:
  const hero = el("main", { id: "comix-offline-hero" },
    el("img", { src: "chrome://browser/content/comix/comix-nointernet.svg", alt: "" }), el("h1", …), el("p", { class: "ch-sub" }, …),
    el("ul", …), el("div", { class: "ch-actions" }, retry, play), el("p", { class: "ch-wait" }, …)); */
  // v1.7.7 hang fix: holding Space repeats keydown many times a second and each one started a
  // new navigation. Ignore repeats and go only once.
  let going = false;
  addEventListener("keydown", e => {
    if (going || e.repeat) { if (e.code === "Space") e.preventDefault(); return; }
    if ((e.code === "Space" || e.code === "ArrowUp") && !e.ctrlKey && !e.altKey && !e.metaKey
        && !/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target?.tagName || "")) {
      e.preventDefault();
      going = true;
      playInline(); // was: location.href = GAME (blocked from the error page's process)
    }
  });
  document.documentElement.classList.add("comix-offline");
  document.body.append(hero);
  // back online: load the page by itself
  addEventListener("online", () => setTimeout(() => location.reload(), 800), { once: true });
}

// The page builds itself asynchronously (and may swap in <net-error-card>), so wait a moment.
// if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(show, 300), { once: true });
// else setTimeout(show, 300);
// v1.7.7: the page stays hidden (comix-content.css) until :root.comix-ready, so Firefox's own
// error layout no longer flashes before ours. Run as soon as the error code is there.
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(showHero, 30), { once: true });
else setTimeout(showHero, 30);
