/* Comix update page — Developed by rotexit (rotexit.com) */
"use strict";
const { ComixUpdate } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixUpdate.sys.mjs");
const $ = id => document.getElementById(id);
const mb = n => (n / 1048576).toFixed(1) + " MB";

$("cur").textContent = ComixUpdate.currentVersion;
$("later").onclick = () => window.close();

function showInfo(info) {
  if (info.error) {
    $("title").textContent = "Couldn't check for updates";
    $("sub").textContent = "Check your connection and try again later.";
    return;
  }
  if (!info.available) {
    $("title").textContent = "Comix is up to date";
    $("sub").textContent = `You have the newest version, ${ComixUpdate.currentVersion}.`;
    $("later").textContent = "Close";
    return;
  }
  $("title").textContent = `Comix ${info.version} is ready`;
  if (info.notes) { $("notes").textContent = info.notes; $("notes-box").hidden = false; }
  $("go").hidden = false;
}

function progress(d) {
  $("bar-box").hidden = false;
  const pct = d.hasProgress ? d.progress : 0;
  $("bar").style.width = pct + "%";
  if (d.succeeded) {
    document.body.classList.remove("downloading");
    $("bar").style.width = "100%";
    $("status").textContent = "Downloaded. Comix will close, install the update and you can open it again.";
    $("install").hidden = false;
  } else if (d.error || d.canceled) {
    document.body.classList.remove("downloading");
    $("status").textContent = "The download stopped. Try again.";
    $("go").hidden = false;
    $("go").textContent = "Try again";
  } else {
    const speed = d.speed ? ` · ${mb(d.speed)}/s` : "";
    $("status").textContent = d.totalBytes ? `${mb(d.currentBytes)} of ${mb(d.totalBytes)} · ${pct}%${speed}` : `${mb(d.currentBytes)}${speed}`;
  }
}

$("go").onclick = async () => {
  $("go").hidden = true;
  document.body.classList.add("downloading");
  $("title").textContent = `Downloading Comix ${ComixUpdate.latest.version}…`;
  try { progress(await ComixUpdate.startDownload(progress)); }
  catch (e) { $("status").textContent = e.message; $("go").hidden = false; }
};
$("install").onclick = () => {
  try { ComixUpdate.install(); } catch (e) { $("status").textContent = e.message; }
};

(ComixUpdate.latest ? Promise.resolve(ComixUpdate.latest) : ComixUpdate.check({ notify: false })).then(showInfo);
