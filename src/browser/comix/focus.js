/* Comix Focus Mode page logic — chrome privileges. Developed by rotexit (rotexit.com) */
"use strict";
const $ = id => document.getElementById(id);
const { ComixFocus } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixFocus.sys.mjs");
ComixFocus.init();

const site = new URLSearchParams(location.search).get("site");

function paint() {
  const on = ComixFocus.active;
  $("start").hidden = on;
  $("running-actions").hidden = !on;
  $("timer").hidden = !on;
  if (on) {
    const left = Math.max(0, ComixFocus.until * 1000 - Date.now());
    const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
    $("timer").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    $("title").textContent = "Stay focused";
    $("msg").textContent = site ? `${site} is paused while Focus Mode is on. You've got this.` : "Focus Mode is on.";
  } else if (site) {
    // time is up: go back to the site the user wanted
    $("title").textContent = "Focus time is over";
    $("msg").textContent = "Nice work! Opening " + site + "…";
    location.href = "https://" + site + "/";
  } else {
    $("title").textContent = "Focus Mode";
    $("msg").textContent = "Pause distracting sites for a while.";
  }
}

$("sites").value = ComixFocus.sites.join(", ");
for (const b of document.querySelectorAll("[data-min]")) {
  b.addEventListener("click", () => {
    ComixFocus.setSites($("sites").value.split(/[\s,]+/));
    ComixFocus.start(parseInt(b.dataset.min, 10));
    paint();
  });
}
$("stop").addEventListener("click", () => { ComixFocus.stop(); paint(); });
paint();
setInterval(paint, 1000);
