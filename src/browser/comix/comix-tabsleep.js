/* Comix Tab Sleep — Developed by rotexit (rotexit.com)
 * Loaded in every browser window (browser.xhtml). Every minute, unloads ("discards")
 * background tabs that have not been used for comix.tabs.sleep.afterMinutes, which
 * frees their RAM. A sleeping tab reloads when clicked.
 * Never sleeps: the selected tab, pinned tabs, tabs playing audio, tabs sharing
 * camera/mic/screen, or tabs that refuse to unload (e.g. unsaved form data). */
"use strict";

// v1.7.5: about:comix-* pages the binary doesn't know yet (about:comix-api etc.) are registered from JS.
try {
  ChromeUtils.importESModule("chrome://browser/content/comix/ComixAbout.sys.mjs").registerEverywhere();
} catch (e) { console.error("Comix about pages:", e); }

var ComixTabSleep = {
  _timer: null,

  init() {
    this._timer = setInterval(() => this.tick(), 20 * 1000);
    this._syncIndicator = () => {
      document.documentElement.toggleAttribute(
        "comix-sleep-indicator",
        Services.prefs.getBoolPref("comix.tabs.sleep.showIndicator", true)
      );
    };
    this._syncIndicator();
    Services.prefs.addObserver("comix.tabs.sleep.showIndicator", this._syncIndicator);
    window.addEventListener("load", () => this.addMenuItem(), { once: true });
    window.addEventListener(
      "unload",
      () => {
        clearInterval(this._timer);
        Services.prefs.removeObserver("comix.tabs.sleep.showIndicator", this._syncIndicator);
      },
      { once: true }
    );
  },

  // "Comix Settings" in the Tools menu (menu bar), opens about:comix
  addMenuItem() {
    const popup = document.getElementById("menu_ToolsPopup");
    if (!popup || document.getElementById("comix-settings-menuitem")) {
      return;
    }
    const item = document.createXULElement("menuitem");
    item.id = "comix-settings-menuitem";
    item.setAttribute("label", "Comix Settings");
    item.addEventListener("command", () => {
      switchToTabHavingURI("about:comix", true);
    });
    popup.prepend(item);
  },

  // Tabs that may be put to sleep, across all windows, least recently used first.
  sleepCandidates() {
    const tabs = [];
    for (const w of Services.wm.getEnumerator("navigator:browser")) {
      if (w.closed || !w.gBrowser) continue;
      for (const tab of w.gBrowser.tabs) {
        if (tab.selected || tab.pinned || tab.soundPlaying || tab.hasAttribute("sharing") ||
            !tab.linkedPanel || tab.hasAttribute("pending")) continue;
        tabs.push({ tab, gBrowser: w.gBrowser });
      }
    }
    return tabs.sort((a, b) => (a.tab.lastAccessed || 0) - (b.tab.lastAccessed || 0));
  },

  async totalMemoryMB() {
    const info = await ChromeUtils.requestProcInfo();
    let total = info.memory || 0;
    for (const c of info.children) total += c.memory || 0;
    return total / (1024 * 1024);
  },

  // RAM Guard: keep Comix under comix.ramguard.limitMB by sleeping the oldest tabs.
  // Runs only in the most recent window so several windows don't all act at once.
  async ramGuard() {
    if (!Services.prefs.getBoolPref("comix.ramguard.enabled", true) ||
        Services.wm.getMostRecentWindow("navigator:browser") !== window || this._guarding) {
      return;
    }
    this._guarding = true;
    try {
      const limit = Math.max(512, Services.prefs.getIntPref("comix.ramguard.limitMB", 2048));
      let slept = 0;
      for (const { tab, gBrowser: gb } of this.sleepCandidates()) {
        if ((await this.totalMemoryMB()) <= limit || slept >= 5) break;
        if (gb.discardBrowser(tab) !== false) slept++;
        await new Promise(r => setTimeout(r, 1500)); // let the process release memory
      }
    } catch (e) {
      console.error("Comix RAM Guard:", e);
    } finally {
      this._guarding = false;
    }
  },

  tick() {
    this.ramGuard();
    if (!Services.prefs.getBoolPref("comix.tabs.sleep.enabled", true)) {
      return;
    }
    // v1.6 Battery Saver: shorter wait while on battery (ComixBattery.sys.mjs)
    // const minutes = Math.max(1, Services.prefs.getIntPref("comix.tabs.sleep.afterMinutes", 30));
    const minutes = Math.max(1, ChromeUtils.importESModule("chrome://browser/content/comix/ComixBattery.sys.mjs")
      .ComixBattery.sleepMinutes(Services.prefs.getIntPref("comix.tabs.sleep.afterMinutes", 30)));
    const cutoff = Date.now() - minutes * 60 * 1000;
    for (const tab of gBrowser.tabs) {
      if (
        tab.selected ||
        tab.pinned ||
        tab.soundPlaying ||
        tab.hasAttribute("sharing") ||
        !tab.linkedPanel || // already asleep
        (tab.lastAccessed || Date.now()) > cutoff
      ) {
        continue;
      }
      try {
        gBrowser.discardBrowser(tab);
      } catch (e) {
        console.error("Comix Tab Sleep:", e);
      }
    }
  },
};

ComixTabSleep.init();

// Comix Ad Blocker: one app-wide instance (module singleton), started by the first window.
try {
  ChromeUtils.importESModule("chrome://browser/content/comix/ComixAdBlock.sys.mjs").ComixAdBlock.init();
} catch (e) {
  console.error("Comix ad blocker failed to start:", e);
}

// Comix New Tab: new tabs open about:comix-newtab (turn off with comix.newtab.enabled = false).
try {
  const NEWTAB = "about:comix-newtab";
  if (!gInitialPages.includes(NEWTAB)) gInitialPages.push(NEWTAB);
  const { AboutNewTab } = ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs");
  if (Services.prefs.getBoolPref("comix.newtab.enabled", true)) {
    if (AboutNewTab.newTabURL !== NEWTAB) AboutNewTab.newTabURL = NEWTAB;
  } else if (AboutNewTab.newTabURL === NEWTAB) {
    AboutNewTab.resetNewTabURL();
  }
} catch (e) {
  console.error("Comix new tab setup failed:", e);
}

// Comix look for built-in pages (Settings, Add-ons, ...): one app-wide user sheet.
try {
  const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
  const sheet = Services.io.newURI("chrome://browser/content/comix/comix-content.css");
  if (!sss.sheetRegistered(sheet, sss.USER_SHEET)) sss.loadAndRegisterSheet(sheet, sss.USER_SHEET);
} catch (e) {
  console.error("Comix page style failed:", e);
}

// Comix Downloads: "Show all downloads", Ctrl+Shift+Y and Library > Downloads open
// about:comix-downloads (turn off with comix.downloads.enabled = false).
try {
  if (Services.prefs.getBoolPref("comix.downloads.enabled", true) && window.BrowserCommands) {
    const firefoxDownloadsUI = BrowserCommands.downloadsUI.bind(BrowserCommands);
    BrowserCommands.downloadsUI = function () {
      if (!Services.prefs.getBoolPref("comix.downloads.enabled", true)) return firefoxDownloadsUI();
      switchToTabHavingURI("about:comix-downloads", true, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
    };
  }
} catch (e) {
  console.error("Comix downloads hook failed:", e);
}

// Make sure all Comix themes are installed. Firefox only does this from its own welcome
// screen or about:addons; installing an already-installed version is a no-op.
ChromeUtils.importESModule("resource:///modules/BuiltInThemes.sys.mjs")
  .BuiltInThemes.ensureBuiltInThemes()
  .then(async () => {
    // test hook: switch to a theme by id at start-up (pref comix.test.theme), used by the theme screenshot pass
    const id = Services.prefs.getCharPref("comix.test.theme", "");
    if (!id) return;
    const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
    const a = await AddonManager.getAddonByID(id);
    if (a && !a.isActive) await a.enable();
  })
  .catch(e => console.error("Comix themes install failed:", e));

// Comix Focus Mode, Dark Pages and Updates: app-wide module singletons.
// v1.6: + ComixAutoTheme (day/night theme), ComixNet (data meter, request rules), ComixType (Bangla typing)
for (const name of ["ComixFocus", "ComixDark", "ComixUpdate", "ComixAutoTheme", "ComixNet", "ComixType"]) {
  try {
    ChromeUtils.importESModule(`chrome://browser/content/comix/${name}.sys.mjs`)[name].init();
  } catch (e) {
    console.error(`${name} failed to start:`, e);
  }
}

// v1.6: Comix Help (about:comix-help) instead of the old support website.
//  - Help → Get Help opens it; Mozilla-only items (share ideas, switch device,
//    refer a friend) are hidden by comix-ui.css.
//  - After an update, a small bar offers "What's new" once per version.
try {
  const openFirefoxHelp = window.openHelpLink;
  window.openHelpLink = function (topic, ...rest) {
    if (topic === "firefox-help" || topic === "get-help") {
      return switchToTabHavingURI("about:comix-help", true, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
    }
    return openFirefoxHelp(topic, ...rest);
  };
  const helpPopup = document.getElementById("menu_HelpPopup");
  if (helpPopup && !document.getElementById("comix-whatsnew-item")) {
    const item = document.createXULElement("menuitem");
    item.id = "comix-whatsnew-item";
    item.setAttribute("label", "What's new in Comix");
    item.addEventListener("command", () => switchToTabHavingURI("about:comix-help#new", true, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }));
    document.getElementById("menu_openHelp")?.after(item);
  }
  const version = Services.prefs.getStringPref("comix.version", "");
  const seen = Services.prefs.getStringPref("comix.whatsnew.seen", "");
  if (!seen) {
    // brand-new install: the Welcome screen covers it
    Services.prefs.setStringPref("comix.whatsnew.seen", version);
  } else if (version && seen !== version && version.split(".").slice(0, 2).join(".") !== seen.split(".").slice(0, 2).join(".")) {
    Services.prefs.setStringPref("comix.whatsnew.seen", version); // only the first window shows the bar
    window.addEventListener("load", () => setTimeout(() => {
      gNotificationBox.appendNotification("comix-whatsnew", {
        label: `Comix is now version ${version}.`,
        priority: gNotificationBox.PRIORITY_INFO_MEDIUM,
      }, [{ label: "See what's new", callback: () => { switchToTabHavingURI("about:comix-help#new", true, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }); } }]);
    }, 2500), { once: true });
  }
} catch (e) {
  console.error("Comix help hook failed:", e);
}

// v1.6 Battery Saver (roadmap 25): needs a window for navigator.getBattery(); starts once.
try {
  ChromeUtils.importESModule("chrome://browser/content/comix/ComixBattery.sys.mjs").ComixBattery.init(window);
} catch (e) {
  console.error("Comix battery saver failed:", e);
}

// v1.6 Bangla phonetic typing (roadmap 71): "বাং" in the address bar while it is on; click to turn off.
try {
  const anchor = document.getElementById("page-action-buttons");
  if (anchor && !document.getElementById("comix-bangla-typing")) {
    const b = document.createXULElement("hbox");
    b.id = "comix-bangla-typing";
    b.className = "urlbar-page-action";
    b.setAttribute("role", "button");
    b.setAttribute("tooltiptext", "Bangla typing is on: English letters become Bangla (Ctrl+Alt+B to turn off)");
    const l = document.createXULElement("label");
    l.setAttribute("value", "বাং");
    b.append(l);
    b.addEventListener("click", e => { if (e.button === 0) Services.prefs.setBoolPref("comix.bangla.typing", false); });
    anchor.prepend(b);
    const paint = () => { b.hidden = !Services.prefs.getBoolPref("comix.bangla.typing", false); };
    Services.prefs.addObserver("comix.bangla.typing", paint);
    window.addEventListener("unload", () => Services.prefs.removeObserver("comix.bangla.typing", paint), { once: true });
    paint();
  }
} catch (e) {
  console.error("Comix Bangla typing badge failed:", e);
}

// v1.6 Browser lock (roadmap 74): a full-window lock screen until the PIN is typed.
try {
  const { ComixLock } = ChromeUtils.importESModule("chrome://browser/content/comix/ComixLock.sys.mjs");
  const NS = "http://www.w3.org/1999/xhtml";
  let screen = null;
  const blockKeys = e => {
    if (!screen) return;
    if (e.target?.id === "comix-lock-pin" && !(e.ctrlKey || e.altKey || e.metaKey) || e.key === "Tab") return;
    if (e.target?.closest?.("#comix-lock") && (e.key === "Enter" || e.key === " ") && !(e.ctrlKey || e.altKey)) return; // buttons on the lock screen
    if (e.target?.id === "comix-lock-pin" && e.ctrlKey && /^[acvxz]$/i.test(e.key)) return; // edit keys in the box
    e.stopPropagation();
    e.preventDefault();
  };
  /* v1.7.7 lock screen redesign: clock + date, Comi, PIN box with show/hide, "Forgot PIN?" reset.
   * (v1.6 version: Comi image, "Comix is locked", PIN input, Unlock button, status line.) */
  let clockTimer = 0;
  const el = (tag, props = {}, ...kids) => { const n = document.createElementNS(NS, tag); Object.assign(n, props); n.append(...kids); return n; };
  const showLock = () => {
    if (screen || !ComixLock.enabled || ComixLock.unlocked) return;
    screen = el("div", { id: "comix-lock" });
    const time = el("div", { className: "cl-time" });
    const date = el("div", { className: "cl-date" });
    const tick = () => {
      const d = new Date();
      time.textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      date.textContent = d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
    };
    tick();
    clockTimer = setInterval(tick, 10000);

    const box = el("form", { className: "cl-card" });
    const img = el("img", { src: "chrome://browser/content/comix/comix-mascot.svg", alt: "" });
    const h = el("h1", { textContent: "Comix is locked" });
    const sub = el("p", { className: "cl-sub", textContent: "Type your PIN or password to continue." });
    // v1.7.7: which profile is locked (user request) — avatar letter in the profile's colour + name
    let profName = "";
    try {
      profName = (window.ComixProfiles?.svc || ChromeUtils.importESModule("resource:///modules/profiles/SelectableProfileService.sys.mjs").SelectableProfileService)
        .currentProfile?.name || "";
    } catch {}
    const prof = el("div", { className: "cl-profile", hidden: !profName });
    if (profName) {
      const av = el("span", { className: "cl-avatar", textContent: profName.trim()[0]?.toUpperCase() || "P" });
      try { av.style.background = window.ComixProfiles._color(profName); } catch {}
      prof.append(av, el("span", { textContent: profName }));
    }
    const input = el("input", { id: "comix-lock-pin", type: "password", placeholder: "PIN or password", autocomplete: "off" });
    const eye = el("button", { type: "button", className: "cl-eye", title: "Show", textContent: "👁" });
    eye.addEventListener("click", () => { input.type = input.type === "password" ? "text" : "password"; eye.classList.toggle("on"); input.focus(); });
    const field = el("div", { className: "cl-field" }, input, eye);
    const btn = el("button", { className: "cl-go", textContent: "Unlock" });
    const msg = el("p", { className: "cl-msg" });
    msg.setAttribute("role", "status");
    const forgot = el("button", { type: "button", className: "cl-link", textContent: "Forgot PIN?" });
    box.append(img, h, prof, sub, field, btn, msg, forgot);
    box.addEventListener("submit", async e => {
      e.preventDefault();
      if (!input.value) return input.focus();
      const r = await ComixLock.unlock(input.value);
      if (!r.ok) {
        input.value = "";
        msg.textContent = r.wait ? `Too many tries. Wait ${r.wait} seconds.` : "That's not right. Try again.";
        box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
        input.focus();
      }
    });

    // Forgot PIN: second card that explains what a reset clears
    const reset = el("div", { className: "cl-card cl-reset", hidden: true },
      el("h1", { textContent: "Reset the lock?" }),
      el("p", { className: "cl-sub", textContent: "Without the PIN, the lock can only be removed together with your private browsing data:" }),
      el("ul", {}, el("li", { textContent: "Open tabs, history and downloads list" }),
        el("li", { textContent: "Cookies and sign-ins (you'll be signed out of websites)" }),
        el("li", { textContent: "Cache and site data" })),
      el("p", { className: "cl-sub", textContent: "Bookmarks, settings and saved passwords are kept." }));
    const doReset = el("button", { type: "button", className: "cl-go cl-danger", textContent: "Clear data and remove lock" });
    const back = el("button", { type: "button", className: "cl-link", textContent: "Back" });
    reset.append(doReset, back);
    forgot.addEventListener("click", () => { box.hidden = true; reset.hidden = false; doReset.focus(); });
    back.addEventListener("click", () => { reset.hidden = true; box.hidden = false; input.focus(); });
    doReset.addEventListener("click", async () => {
      doReset.disabled = true;
      doReset.textContent = "Clearing…";
      try { await ComixLock.forgotReset(); } catch (err) { console.error("Comix lock reset failed:", err); doReset.disabled = false; doReset.textContent = "Try again"; }
    });

    // v1.7.7: minimise / close Comix from the lock screen (it covers the real window buttons)
    const minBtn = el("button", { type: "button", className: "cl-win", title: "Minimise", textContent: "—" });
    const closeBtn = el("button", { type: "button", className: "cl-win cl-close", title: "Close Comix", textContent: "✕" });
    minBtn.addEventListener("click", () => window.minimize());
    closeBtn.addEventListener("click", () => Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit));
    const winBar = el("div", { className: "cl-winbar" }, minBtn, closeBtn);

    screen.append(winBar, el("div", { className: "cl-clock" }, time, date), box, reset);
    document.documentElement.append(screen);
    gBrowser.selectedBrowser.docShellIsActive = false; // stop painting the page behind
    // v1.7.7 focus fix: the page (content process) kept keyboard focus, so typing went nowhere.
    // Pull focus into the chrome window and the PIN box, and again whenever the window is activated.
    const focusPin = () => {
      if (!screen || box.hidden) return;
      try { Services.focus.setFocus(input, Services.focus.FLAG_BYMOUSE); } catch {}
      input.focus();
    };
    screen.addEventListener("mousedown", e => { if (!e.target.closest("button, input")) { e.preventDefault(); focusPin(); } });
    window.addEventListener("activate", focusPin);
    screen._unfocus = () => window.removeEventListener("activate", focusPin);
    requestAnimationFrame(() => requestAnimationFrame(focusPin));
    setTimeout(focusPin, 150);
    setTimeout(focusPin, 600);
  };
  const hideLock = () => {
    if (!screen) return;
    screen._unfocus?.();
    screen.remove();
    screen = null;
    clearInterval(clockTimer);
    gBrowser.selectedBrowser.docShellIsActive = true;
  };
  window.addEventListener("keydown", blockKeys, true);
  window.addEventListener("keypress", blockKeys, true);
  ComixLock.initAutoLock(); // v1.7.7 idle auto-lock (once per app)
  const onLock = (s, t, data) => {
    if (data === "locked") return showLock();
    hideLock();
    // v1.7.7 Forgot-PIN reset: start over with one new tab so nothing old stays on screen
    if (data === "reset") {
      const fresh = gBrowser.addTrustedTab(BROWSER_NEW_TAB_URL);
      gBrowser.removeAllTabsBut(fresh, { skipWarnAboutClosingTabs: true });
    }
  };
  Services.obs.addObserver(onLock, "comix-lock-changed");
  window.addEventListener("unload", () => Services.obs.removeObserver(onLock, "comix-lock-changed"), { once: true });
  if (document.readyState === "complete") showLock();
  else window.addEventListener("load", showLock, { once: true });
} catch (e) {
  console.error("Comix browser lock failed:", e);
}

/* v1.7 Comix layout: "oneline" (default) puts tabs, address bar and buttons in one
 * row; "classic" keeps the old two-row look. CSS reads :root[comix-layout]. */
(function comixLayout() {
  const sync = () => document.documentElement.setAttribute(
    "comix-layout", Services.prefs.getStringPref("comix.layout", "oneline"));
  sync();
  Services.prefs.addObserver("comix.layout", sync);
  window.addEventListener("unload", () => Services.prefs.removeObserver("comix.layout", sync), { once: true });
})();

/* v1.7: Comix menu + right-click Comix group (comix-menus.js) */
try { Services.scriptloader.loadSubScript("chrome://browser/content/comix/comix-update-ui.js", window); } catch (e) { console.error("Comix update strip:", e); }
try { Services.scriptloader.loadSubScript("chrome://browser/content/comix/comix-menus.js", window); }
catch (e) { console.error("Comix menus failed to load:", e); }

// v1.7.6: keep the site-facing user agent at "Firefox/<engine major>" (see firefox-branding.js)
try {
  const v = parseInt(Services.appinfo.platformVersion, 10);
  if (v) Services.prefs.getDefaultBranch("").setStringPref("general.useragent.override",
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:${v}.0) Gecko/20100101 Firefox/${v}.0`);
} catch (e) { console.error(e); }

// v1.7.6 Comix Bookmarks: "Bookmarks" (Ctrl+Shift+O, menus, Ctrl+K) opens about:comix-bookmarks.
// The engine's Library window is still used for History/Downloads and when comix.bookmarks.enabled is false.
try {
  const enginePlaces = PlacesCommandHook.showPlacesOrganizer.bind(PlacesCommandHook);
  PlacesCommandHook.showPlacesOrganizer = function (item, ...rest) {
    const name = Array.isArray(item) ? item[0] : item;
    if (name === "AllBookmarks" && Services.prefs.getBoolPref("comix.bookmarks.enabled", true)) {
      switchToTabHavingURI("about:comix-bookmarks", true, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
      return;
    }
    return enginePlaces(item, ...rest);
  };
} catch (e) { console.error("Comix bookmarks hook failed:", e); }

// test hook: log what element sits on top of each window button (pref comix.test.hit)
if (Services.prefs.getBoolPref("comix.test.hit", false)) {
  window.addEventListener("sizemodechange", () => dump(`[comix] sizemode=${document.documentElement.getAttribute("sizemode")} ${window.windowState}\n`));
  window.addEventListener("unload", () => dump("[comix] window closed\n"));
  window.addEventListener("mousedown", e => dump(`[comix] mousedown at ${e.screenX},${e.screenY} on ${e.target.className || e.target.id || e.target.localName}\n`), true);
  setTimeout(() => {
    for (const c of ["titlebar-min", "titlebar-max", "titlebar-restore", "titlebar-close"]) {
      for (const b of document.querySelectorAll("." + c)) {
        const r = b.getBoundingClientRect();
        if (!r.width) continue;
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        dump(`[comix] hit ${c} rect=${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)} top=${top?.id || top?.className || top?.localName} ok=${b === top || b.contains(top)}\n`);
      }
    }
  }, 4000);
}

// v1.7.6: the very first Comix window opens maximised (full screen), like other browsers.
// Later windows keep whatever size the user left them at.
try {
  if (!Services.prefs.getBoolPref("comix.firstRunMaximized", false)) {
    Services.prefs.setBoolPref("comix.firstRunMaximized", true);
    if (window.windowState !== window.STATE_MAXIMIZED) window.maximize();
  }
} catch (e) { console.error(e); }

/* v1.7.7: when a page fails to load, move keyboard focus from the address bar into the
 * error page (like Chrome), so Space starts Comi Run right away (user: "Space does nothing"). */
try {
  gBrowser.addTabsProgressListener({
    onLocationChange(browser, webProgress, request, location, flags) {
      if (!webProgress?.isTopLevel || !(flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_ERROR_PAGE)) return;
      if (browser !== gBrowser.selectedBrowser) return;
      setTimeout(() => { if (browser === gBrowser.selectedBrowser) browser.focus(); }, 0);
    },
  });
} catch (e) {
  console.error("Comix error-page focus failed:", e);
}

/* Test hook (comix.test.space = ms delay): after that delay press Space through the real input
 * path (nsITextInputProcessor → whatever has focus). Used to check "Space starts Comi Run". */
try {
  const ms = Services.prefs.getIntPref("comix.test.space", 0);
  if (ms) setTimeout(() => {
    const tip = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
    tip.beginInputTransactionForTests(window);
    const ev = new KeyboardEvent("", { key: " ", code: "Space", keyCode: 32 });
    dump(`[comix] test space → focused: ${document.activeElement?.id || document.activeElement?.localName}\n`);
    tip.keydown(ev);
    tip.keyup(ev);
  }, ms);
} catch (e) { dump("[comix] test space failed " + e + "\n"); }
