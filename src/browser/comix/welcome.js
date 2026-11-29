// Comix welcome page — shows the Comix version (kept in sync from /VERSION at build time).
"use strict";
const COMIX_VERSION = "@COMIX_VERSION@";
document.getElementById("ver").textContent = COMIX_VERSION.startsWith("@") ? "" : "v" + COMIX_VERSION;
