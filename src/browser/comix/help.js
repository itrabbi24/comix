/* about:comix-help — Developed by Rotexit (rotexit.com) */
"use strict";
document.getElementById("ver").textContent = Services.prefs.getStringPref("comix.version", "");
try {
  const { ComixMode } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixMode.sys.mjs");
  document.body.classList.toggle("general", !ComixMode.isDev);
} catch {}
// Seen the news for this version: the "What's new" bar stops showing.
Services.prefs.setStringPref("comix.whatsnew.seen", Services.prefs.getStringPref("comix.version", ""));
