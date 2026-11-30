/* Comix Bangla phonetic typing — parent side (roadmap 71). Developed by rotexit (rotexit.com) */

export class ComixTypeParent extends JSWindowActorParent {
  receiveMessage(msg) {
    if (msg.name === "ComixType:toggle") ComixType.toggle();
    else if (msg.name === "ComixType:copied") ComixType.remember(msg.data.text, msg.data.host);
    else if (msg.name === "ComixType:gesture") {
      const win = this.browsingContext.top.embedderElement?.ownerGlobal;
      if (!win?.gBrowser) return;
      const browser = this.browsingContext.top.embedderElement;
      switch (msg.data.dir) {
        case "left": if (browser.canGoBack) browser.goBack(); break;
        case "right": if (browser.canGoForward) browser.goForward(); break;
        case "up": win.BrowserCommands.openTab(); break;
        case "down": browser.reload(); break;
      }
    }
  }
}

export const ComixType = {
  _started: false,
  get on() { return Services.prefs.getBoolPref("comix.bangla.typing", false); },
  toggle() { Services.prefs.setBoolPref("comix.bangla.typing", !this.on); },
  // Clipboard history (roadmap 21): kept in memory for this session only, newest first, max 20.
  history: [],
  remember(text, host) {
    this.history = [{ text, host, when: Date.now() }, ...this.history.filter(h => h.text !== text)].slice(0, 20);
  },
  clearHistory() { this.history = []; },
  init() {
    if (this._started) return;
    this._started = true;
    try {
      ChromeUtils.registerWindowActor("ComixType", {
        parent: { esModuleURI: "chrome://browser/content/comix/ComixType.sys.mjs" },
        child: {
          esModuleURI: "chrome://browser/content/comix/ComixTypeChild.sys.mjs",
          events: {
            keydown: { capture: true },
            copy: { capture: true, mozSystemGroup: true },
            cut: { capture: true, mozSystemGroup: true },
            mousedown: { capture: true, mozSystemGroup: true },
            mouseup: { capture: true, mozSystemGroup: true },
            contextmenu: { capture: true },
          },
        },
        matches: ["http://*/*", "https://*/*", "file:///*"],
        allFrames: true,
      });
    } catch (e) {
      if (!/already registered/i.test(String(e))) console.error("Comix Bangla typing actor:", e);
    }
  },
};
