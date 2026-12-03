/* Comix default preferences — Developed by rotexit (rotexit.com)
 * Loaded as default prefs from the Comix branding folder. */

// --- Identity / pages ---
pref("startup.homepage_override_url", "");
pref("startup.homepage_welcome_url", "about:comix-welcome");
pref("browser.preferences.moreFromMozilla", false);
pref("comix.tabs.sleep.showIndicator", true);
pref("startup.homepage_welcome_url.additional", "");
pref("browser.aboutwelcome.enabled", false);
pref("app.releaseNotesURL", "https://rotexit.com/");
pref("app.vendorURL", "https://rotexit.com/");
pref("app.productInfo.baseURL", "https://rotexit.com/");
pref("app.feedback.baseURL", "https://rotexit.com/");
pref("browser.shell.checkDefaultBrowser", true);

// --- Updates: no Mozilla update server for Comix (yet) ---
pref("app.update.interval", 86400);
pref("app.update.promptWaitTime", 86400);
pref("app.update.url.manual", "https://rotexit.com/");
pref("app.update.url.details", "https://rotexit.com/");
pref("app.update.checkInstallTime.days", 63);
pref("app.update.badgeWaitTime", 0);

// --- Low RAM: unload idle/background tabs, lazy restore ---
pref("browser.tabs.unloadOnLowMemory", true);
pref("browser.low_commit_space_threshold_mb", 2048);
pref("browser.sessionstore.restore_on_demand", true);
pref("browser.sessionstore.restore_tabs_lazily", true);
pref("dom.ipc.processCount", 4);
pref("browser.cache.memory.capacity", 131072);
pref("dom.ipc.processPrelaunch.enabled", false);      // no idle pre-started content process
pref("browser.newtab.preload", false);                // don't keep a hidden new-tab page in RAM
pref("browser.sessionhistory.max_total_viewers", 2);  // fewer cached back/forward pages
pref("media.memory_cache_max_size", 32768);
pref("browser.sessionstore.max_tabs_undo", 10);
pref("browser.sessionstore.interval", 60000);         // write session less often
// Comix Tab Sleep (src/browser/comix/comix-tabsleep.js)
pref("comix.tabs.sleep.enabled", true);
pref("comix.tabs.sleep.afterMinutes", 30);
// Comix RAM Guard: sleep oldest tabs when Comix uses more than this
pref("comix.ramguard.enabled", true);
pref("comix.ramguard.limitMB", 2048);

// --- Privacy: no telemetry, no studies, no sponsored content ---
pref("datareporting.healthreport.uploadEnabled", false);
pref("datareporting.policy.dataSubmissionEnabled", false);
pref("toolkit.telemetry.enabled", false);
pref("toolkit.telemetry.unified", false);
pref("toolkit.telemetry.archive.enabled", false);
pref("app.shield.optoutstudies.enabled", false);
pref("app.normandy.enabled", false);
pref("browser.discovery.enabled", false);
pref("extensions.pocket.enabled", false);
pref("browser.newtabpage.activity-stream.showSponsored", false);
pref("browser.newtabpage.activity-stream.showSponsoredTopSites", false);
pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);
pref("browser.newtabpage.activity-stream.feeds.telemetry", false);
pref("browser.newtabpage.activity-stream.telemetry", false);
pref("browser.urlbar.suggest.quicksuggest.sponsored", false);
pref("browser.urlbar.suggest.quicksuggest.nonsponsored", false);
pref("privacy.trackingprotection.enabled", true);
pref("privacy.trackingprotection.socialtracking.enabled", true);
pref("browser.contentblocking.category", "strict");

// --- Look & feel ---
pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);
pref("browser.compactmode.show", true);
pref("sidebar.revamp", true);
pref("browser.tabs.hoverPreview.enabled", true);

// Comix Ad Blocker (src/browser/comix/ComixAdBlock.sys.mjs)
pref("comix.adblock.enabled", true);
pref("comix.adblock.allowlist", "");

// Comix look: own default theme (src/themes), no Firefox recommendations or Labs
// v1.7.6: default is "Comix Clean" (neutral greys, follows system light/dark). Was Aurora:
// pref("extensions.activeThemeID", "comix-aurora@rotexit.com");
pref("extensions.activeThemeID", "default-theme@mozilla.org");
pref("extensions.htmlaboutaddons.recommendations.enabled", false);
pref("extensions.getAddons.showPane", false);
pref("browser.preferences.experimental", false);
pref("browser.preferences.moreFromMozilla", false);
// v1.7.6: bookmarks bar on the new tab only (like other browsers). Was:
// pref("browser.toolbars.bookmarks.visibility", "never");
pref("browser.toolbars.bookmarks.visibility", "newtab");

// Comix New Tab (src/browser/comix/newtab.*) for new tabs and the home page
pref("comix.newtab.enabled", true);
pref("browser.startup.homepage", "about:comix-newtab");
// Mozilla account / Sync UI off (it is a Mozilla service and shows Firefox branding)
pref("identity.fxaccounts.enabled", false);
// No Firefox View
pref("browser.firefox-view.feature-tour", "{\"screen\":\"\",\"complete\":true}");
// Comix Downloads page (src/browser/comix/downloads.*)
pref("comix.downloads.enabled", true);
// Comix Focus Mode, Dark Pages, Updates, Workspaces (src/browser/comix/*.sys.mjs, comix-workspaces.js)
pref("comix.focus.sites", "facebook.com,youtube.com,instagram.com,tiktok.com,x.com,twitter.com,reddit.com,netflix.com");
pref("comix.focus.until", 0);
pref("comix.dark.enabled", false);
pref("comix.dark.exceptions", "youtube.com,github.com,netflix.com");
pref("comix.update.enabled", true);
pref("comix.update.url", "https://rotexit.com/comix/update.json");
pref("comix.workspaces", "[\"Personal\"]");

// Comix Bangla language pack (v1.5.1): our pack is rebuilt from the official one
// with Comix/rotexit names, so it carries no Mozilla signature.
pref("extensions.langpacks.signatures.required", false);

// Comix developer tools v1.6: JS error badge in the address bar, right-click "Copy element".
pref("comix.dev.errorBadge", true);
pref("comix.dev.copyElement", true);
// Local .md files open rendered in about:comix-md (live reload).
pref("comix.dev.markdownPreview", true);
// v1.6: reject cookie consent popups automatically (ComixDevChild.sys.mjs)
pref("comix.cookiebanner.reject", true);
// Light Profiles = containers, always on with the UI
pref("privacy.userContext.enabled", true);
pref("privacy.userContext.ui.enabled", true);
pref("comix.profiles.button", true);
pref("comix.theme.auto", false);

// v1.6 Battery Saver (roadmap 25)
pref("comix.battery.saver", true);

// v1.6 Better Bangla fonts (roadmap 29): Nirmala UI ships with Windows 10/11 and reads
// much better than the old Vrinda default; Bangla text uses sans-serif and is a bit larger.
pref("font.default.x-beng", "sans-serif");
pref("font.name-list.sans-serif.x-beng", "Nirmala UI, Nirmala Text, Vrinda, Akaash, Likhan");
pref("font.name-list.serif.x-beng", "Nirmala UI, Vrinda, Akaash, Likhan");
pref("font.size.variable.x-beng", 17);

// v1.6 Bangla phonetic typing (roadmap 71), off until turned on (Ctrl+Alt+B, Ctrl+K or about:comix)
pref("comix.bangla.typing", false);

// v1.6 Handy extras: mouse gestures (roadmap 49, off by default), clipboard history (roadmap 21, session only)
pref("comix.gestures.enabled", false);
pref("comix.clipboard.history", true);

// v1.6 filter lists for the ad blocker (roadmap 51): off until turned on in about:comix
pref("comix.adblock.lists", false);

// v1.7 Comix own layout (user: "it still feels exactly like Firefox").
// Side tabs were tried first, then the user picked the one-line layout (B):
// tabs, address bar and buttons share one row, the page is a rounded card.
// Side-tab prefs kept here, commented out, in case we offer it as an option.
// pref("sidebar.verticalTabs", true);
// pref("sidebar.visibility", "always-show");
// pref("sidebar.main.tools", "bookmarks,history");
// pref("sidebar.new-sidebar.has-used", true);
// pref("sidebar.verticalTabs.dragToPinPromo.dismissed", true);
// pref("comix.layout", "side");
pref("comix.layout", "oneline");

// v1.7: right-click menu cleanup (user: no AI chatbot, no "Move to Mini Window")
pref("browser.ml.chat.enabled", false);
pref("browser.ml.chat.menu", false);
pref("browser.mini-window.enabled", false);

// v1.7: smooth, Chrome/Edge-like scrolling (user: "smooth scrolling is missing")
pref("general.smoothScroll", true);
pref("general.smoothScroll.msdPhysics.enabled", true);
pref("general.smoothScroll.mouseWheel.durationMinMS", 120);
pref("general.smoothScroll.mouseWheel.durationMaxMS", 280);
// v1.7.6: bounce at the page end left an empty strip (user: "page moves up too far"). Was:
// pref("apz.overscroll.enabled", true);
pref("apz.overscroll.enabled", false);

// v1.7.5: no Mozilla VPN / Focus / Relay promos (with their pictures) on the private window page
pref("browser.promo.focus.enabled", false);
pref("browser.promo.pin.enabled", false);
pref("browser.promo.cookiebanners.enabled", false);
pref("browser.privatebrowsing.vpnpromourl", "");
pref("browser.contentblocking.report.show_mobile_app", false);
pref("browser.vpn_promo.enabled", false);

// v1.7.6: websites see the standard engine token (Firefox/<ver>) instead of
// "Comix/<ver>". Google and other sites served their stripped "basic" page to the
// unknown Comix name. comix-tabsleep.js keeps the version in step with the engine.
pref("general.useragent.override", "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:161.0) Gecko/20100101 Firefox/161.0");
