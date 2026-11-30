/* Comix developer tools — parent side. Developed by Rotexit (rotexit.com)
 *
 *  - registers the "ComixDev" window actor (ComixDevChild.sys.mjs) for web pages
 *  - ComixDevParent forwards error counts to the window (JS error badge, roadmap 56)
 *  - ComixHar: records one tab's network traffic and saves it as a .har file (roadmap 69) */

export class ComixDevParent extends JSWindowActorParent {
  receiveMessage(msg) {
    if (msg.name !== "ComixDev:errors") return;
    const browser = this.browsingContext.top.embedderElement;
    browser?.ownerGlobal?.ComixDevUI?.onErrors(browser, msg.data);
  }
}

export const ComixDev = {
  // Last "Page report" (roadmap 57-59), shown by about:comix-tools#report
  lastReport: null,
  // Last "Screenshot & draw" capture (roadmap 24): {url (PNG data URL), title, scale}
  lastShot: null,
  _started: false,
  init() {
    if (this._started) return;
    this._started = true;
    try {
      ChromeUtils.registerWindowActor("ComixDev", {
        parent: { esModuleURI: "chrome://browser/content/comix/ComixDev.sys.mjs" },
        child: {
          esModuleURI: "chrome://browser/content/comix/ComixDevChild.sys.mjs",
          events: {
            DOMWindowCreated: {},
            DOMContentLoaded: {},
            contextmenu: { capture: true, mozSystemGroup: true },
            pagehide: {},
          },
        },
        matches: ["http://*/*", "https://*/*", "file:///*"],
        allFrames: false,
      });
    } catch (e) {
      if (!/already registered/i.test(String(e))) console.error("Comix dev actor:", e);
    }
    Services.obs.addObserver(this, "http-on-examine-response");
  },

  /* Device preview (about:comix-devices, roadmap 70): many sites forbid being shown
   * inside a frame (X-Frame-Options / CSP frame-ancestors). Only for frames whose
   * top page is about:comix-devices, those two rules are removed, so the preview
   * works; every other page keeps the site's protection. */
  observe(subject) {
    let ch;
    try { ch = subject.QueryInterface(Ci.nsIHttpChannel); } catch { return; }
    const li = ch.loadInfo;
    if (!li || li.externalContentPolicyType !== Ci.nsIContentPolicy.TYPE_SUBDOCUMENT) return;
    let top = "";
    try { top = li.browsingContext?.top?.currentWindowGlobal?.documentURI?.spec || ""; } catch {}
    if (!top.startsWith("about:comix-devices")) return;
    // only direct children of the preview page (the device frames themselves)
    try { if (li.browsingContext?.parent !== li.browsingContext?.top) return; } catch { return; }
    try { ch.setResponseHeader("X-Frame-Options", "", false); } catch {}
    try {
      const csp = ch.getResponseHeader("Content-Security-Policy");
      const cleaned = csp.split(";").filter(d => !/^\s*frame-ancestors\b/i.test(d)).join(";");
      ch.setResponseHeader("Content-Security-Policy", cleaned, false);
    } catch {}
  },
};

/* ---------------- HAR recorder ---------------- */
function headers(visit) {
  const out = [];
  try { visit({ visitHeader: (name, value) => out.push({ name, value }) }); } catch {}
  return out;
}

export const ComixHar = {
  _rec: new Map(), // browser -> { bcId, entries, started }

  isRecording(browser) { return this._rec.has(browser); },
  count(browser) { return this._rec.get(browser)?.entries.length || 0; },

  start(browser) {
    if (!this._rec.size) {
      Services.obs.addObserver(this, "http-on-examine-response");
      Services.obs.addObserver(this, "http-on-examine-cached-response");
      Services.obs.addObserver(this, "http-on-examine-merged-response");
    }
    this._rec.set(browser, { bcId: browser.browsingContext.id, entries: [], started: new Date() });
  },

  stop(browser) {
    const rec = this._rec.get(browser);
    this._rec.delete(browser);
    if (!this._rec.size) {
      for (const t of ["http-on-examine-response", "http-on-examine-cached-response", "http-on-examine-merged-response"]) {
        try { Services.obs.removeObserver(this, t); } catch {}
      }
    }
    return rec;
  },

  observe(subject) {
    let ch;
    try { ch = subject.QueryInterface(Ci.nsIHttpChannel); } catch { return; }
    let topId = 0;
    try { topId = ch.loadInfo?.browsingContext?.top?.id || 0; } catch {}
    for (const rec of this._rec.values()) {
      if (rec.bcId !== topId) continue;
      rec.entries.push(this._entry(ch));
    }
  },

  _entry(ch) {
    let t = {};
    try {
      const tc = ch.QueryInterface(Ci.nsITimedChannel);
      const us = v => (v ? v / 1000 : 0); // PRTime µs -> ms
      t = {
        start: us(tc.channelCreationTime || tc.asyncOpenTime),
        dnsS: us(tc.domainLookupStartTime), dnsE: us(tc.domainLookupEndTime),
        conS: us(tc.connectStartTime), conE: us(tc.connectEndTime), tlsS: us(tc.secureConnectionStartTime),
        reqS: us(tc.requestStartTime), resS: us(tc.responseStartTime), resE: us(tc.responseEndTime) || Date.now(),
      };
    } catch {}
    const d = (a, b) => (a && b && b >= a ? +(b - a).toFixed(2) : -1);
    const timings = {
      blocked: -1,
      dns: d(t.dnsS, t.dnsE),
      connect: d(t.conS, t.conE),
      ssl: d(t.tlsS, t.conE),
      send: 0,
      wait: d(t.reqS, t.resS),
      receive: Math.max(0, d(t.resS, t.resE)),
    };
    const total = Object.values(timings).reduce((s, v) => s + (v > 0 ? v : 0), 0);
    let status = 0, statusText = "", mime = "", httpVersion = "HTTP/1.1";
    try { status = ch.responseStatus; statusText = ch.responseStatusText; } catch {}
    try { mime = ch.contentType || ""; } catch {}
    try { httpVersion = ch.protocolVersion || httpVersion; } catch {}
    const url = ch.URI.spec;
    let query = [];
    try { query = [...new URL(url).searchParams].map(([name, value]) => ({ name, value })); } catch {}
    return {
      startedDateTime: new Date(t.start || Date.now()).toISOString(),
      time: +total.toFixed(2),
      request: {
        method: ch.requestMethod, url, httpVersion,
        headers: headers(v => ch.visitRequestHeaders(v)),
        queryString: query, cookies: [], headersSize: -1, bodySize: -1,
      },
      response: {
        status, statusText, httpVersion,
        headers: headers(v => ch.visitResponseHeaders(v)),
        cookies: [], content: { size: Math.max(0, ch.contentLength), mimeType: mime },
        redirectURL: "", headersSize: -1, bodySize: ch.contentLength,
      },
      cache: {},
      timings,
    };
  },

  toHar(rec, pageTitle) {
    return JSON.stringify({
      log: {
        version: "1.2",
        creator: { name: "Comix", version: Services.prefs.getStringPref("comix.version", "") },
        pages: [{ startedDateTime: rec.started.toISOString(), id: "page_1", title: pageTitle || "", pageTimings: {} }],
        entries: rec.entries.map(e => Object.assign({ pageref: "page_1" }, e)),
      },
    }, null, 2);
  },
};
