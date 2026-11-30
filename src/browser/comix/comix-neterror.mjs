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
function showHero() {
  if (document.getElementById("comix-offline-hero")) return;
  const code = errorCode();
  if (!OFFLINE.has(code) && navigator.onLine) return;
  const bn = (document.documentElement.lang || navigator.language || "").startsWith("bn");
  const T = bn ? {
    title: "ইন্টারনেট সংযোগ নেই", sub: "Comi সিগন্যাল খুঁজছে… এই পেজটা এখন খোলা যাচ্ছে না।",
    tips: ["Wi-Fi বা কেবল ঠিকমতো লাগানো আছে কিনা দেখুন", "রাউটারটা একবার বন্ধ করে আবার চালু করুন", "Airplane mode বন্ধ আছে কিনা দেখুন"],
    retry: "আবার চেষ্টা করুন", play: "Comi Run খেলুন", wait: "অপেক্ষার সময় একটু খেলে নিন — ইন্টারনেট ফিরলে পেজটা নিজেই খুলবে।",
  } : {
    title: "You're offline", sub: "Comi is looking for the signal… this page can't load right now.",
    tips: ["Check that Wi-Fi is on or the cable is plugged in", "Restart your router", "Make sure Airplane mode is off"],
    retry: "Try again", play: "Play Comi Run", wait: "Play while you wait — the page opens by itself when you're back online.",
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
  const hero = el("main", { id: "comix-offline-hero" },
    el("img", { src: "chrome://browser/content/comix/comix-nointernet.svg", alt: "" }),
    el("h1", { text: T.title }),
    el("p", { class: "ch-sub", text: host ? `${T.sub} (${host})` : T.sub }),
    el("ul", {}, ...T.tips.map(t => el("li", { text: t }))),
    el("div", { class: "ch-actions" }, retry, el("a", { class: "ch-play", href: "about:comix-game", text: "☄ " + T.play })),
    el("p", { class: "ch-wait", text: T.wait }));
  document.documentElement.classList.add("comix-offline");
  document.body.append(hero);
  // back online: load the page by itself
  addEventListener("online", () => setTimeout(() => location.reload(), 800), { once: true });
}

// The page builds itself asynchronously (and may swap in <net-error-card>), so wait a moment.
// if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(show, 300), { once: true });
// else setTimeout(show, 300);
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(showHero, 200), { once: true });
else setTimeout(showHero, 200);
