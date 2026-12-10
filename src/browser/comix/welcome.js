// Comix welcome page — shows the Comix version (kept in sync from /VERSION at build time).
"use strict";
const COMIX_VERSION = "@COMIX_VERSION@";
document.getElementById("ver").textContent = COMIX_VERSION.startsWith("@") ? "" : "v" + COMIX_VERSION;

// v1.6: General / Developer mode (ComixMode.sys.mjs). The page runs with chrome privileges.
try {
  const { ComixMode } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixMode.sys.mjs");
  const cards = [...document.querySelectorAll(".mode-card")];
  const paint = () => {
    for (const c of cards) {
      const on = ComixMode.chosen && c.dataset.mode === ComixMode.mode;
      c.classList.toggle("on", on);
      c.setAttribute("aria-checked", String(on));
    }
  };
  for (const c of cards) {
    c.addEventListener("click", () => {
      ComixMode.set(c.dataset.mode);
      paint();
      document.getElementById("mode-note").textContent = c.dataset.mode === "developer"
        ? "Developer mode is on. Press Ctrl+K and type “dev” to see the tools."
        : "General mode is on. You can change this any time in Comix Settings.";
    });
  }
  paint();
} catch (e) {
  console.error("Comix welcome mode:", e);
  document.querySelector(".mode")?.remove();
}

// v1.7.7: "Import data" opens the browser's migration wizard (Chrome, Edge, Opera…).
document.getElementById("import-btn")?.addEventListener("click", () => {
  try {
    const { MigrationUtils } = ChromeUtils.importESModule("resource:///modules/MigrationUtils.sys.mjs");
    MigrationUtils.showMigrationWizard(window.browsingContext.topChromeWindow, {});
  } catch (e) {
    console.error("Comix import failed:", e);
    location.href = "about:preferences#general";
  }
});
