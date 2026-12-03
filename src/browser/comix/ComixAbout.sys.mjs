/* Comix about: pages registered from JavaScript (v1.7.5). Developed by rotexit (rotexit.com)
 * Why: the C++ list in AboutRedirector.cpp needs a full engine rebuild (hours) for every new page,
 * and builds made before a page was added showed "address doesn't look right" (about:comix-api,
 * -tools, -play...). This registers any about:comix-* page that the binary doesn't know yet,
 * in the parent and in every content process. Pages already in the C++ list are left alone. */

const Ci_ = Ci, Cr_ = Cr;
const BASE = "chrome://browser/content/comix/";
const M = Ci_.nsIAboutModule;
const PRIV = M.ALLOW_SCRIPT | M.IS_SECURE_CHROME_UI;
// pages that run untrusted code or frame other sites stay unprivileged content pages
const CONTENT = M.URI_SAFE_FOR_UNTRUSTED_CONTENT | M.ALLOW_SCRIPT | M.URI_MUST_LOAD_IN_CHILD;

export const COMIX_PAGES = {
  "comix": ["settings.html", PRIV],
  "comix-welcome": ["welcome.html", PRIV],
  "comix-newtab": ["newtab.html", PRIV],
  "comix-downloads": ["downloads.html", PRIV],
  "comix-bookmarks": ["bookmarks.html", PRIV], // v1.7.6
  "comix-focus": ["focus.html", PRIV],
  "comix-md": ["markdown.html", PRIV],
  "comix-api": ["api.html", PRIV],
  "comix-help": ["help.html", PRIV],
  "comix-tools": ["tools.html", PRIV],
  "comix-update": ["update.html", PRIV],
  "comix-network": ["network.html", PRIV],
  "comix-devices": ["devices.html", CONTENT],
  "comix-play": ["play.html", CONTENT],
  "comix-game": ["game.html", CONTENT],
};

function makeModule(file, flags) {
  return {
    QueryInterface: ChromeUtils.generateQI(["nsIAboutModule"]),
    newChannel(uri, loadInfo) {
      const target = Services.io.newURI(BASE + file);
      const ch = Services.io.newChannelFromURIWithLoadInfo(target, loadInfo);
      ch.originalURI = uri;
      if (flags & M.URI_SAFE_FOR_UNTRUSTED_CONTENT) {
        ch.owner = Services.scriptSecurityManager.createContentPrincipal(uri, {});
      }
      return ch;
    },
    getURIFlags() { return flags; },
    getChromeURI() { return Services.io.newURI(BASE + file); },
  };
}

let done = false;
export function registerComixAboutPages() {
  if (done) return;
  done = true;
  const reg = Components.manager.QueryInterface(Ci_.nsIComponentRegistrar);
  for (const [name, [file, flags]] of Object.entries(COMIX_PAGES)) {
    const contract = "@mozilla.org/network/protocol/about;1?what=" + name;
    if (reg.isContractIDRegistered(contract)) continue; // already built into the binary
    const mod = makeModule(file, flags);
    const factory = { createInstance(iid) { return mod.QueryInterface(iid); } };
    try {
      reg.registerFactory(Services.uuid.generateUUID(), "Comix about:" + name, contract, factory);
    } catch (e) {
      if (e.result !== Cr_.NS_ERROR_FACTORY_EXISTS) console.error("Comix about:" + name, e);
    }
  }
}

/* parent: register here and in all content processes (now and future ones) */
let procDone = false;
export function registerEverywhere() {
  registerComixAboutPages();
  if (procDone || Services.appinfo.processType !== Services.appinfo.PROCESS_TYPE_DEFAULT) return;
  procDone = true;
  // a data: script is refused ("unsafe filename"), so the process script is a chrome:// file
  try { Services.ppmm.loadProcessScript("chrome://browser/content/comix/comix-about-process.js", true); }
  catch (e) { console.error("Comix about pages (content processes):", e); }
}
