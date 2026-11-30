/* Comix additions to the network error page (about:neterror). Developed by Rotexit (rotexit.com)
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

// The page builds itself asynchronously (and may swap in <net-error-card>), so wait a moment.
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(show, 300), { once: true });
else setTimeout(show, 300);
