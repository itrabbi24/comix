/* Comix Network inspector (v1.7.5, Developer mode). Developed by rotexit (rotexit.com)
 * Records the HTTP requests of one tab while about:comix-network watches it:
 * method, URL, status, type, size, timing, request/response headers and a small
 * part of the request body. Only the watched tabs are recorded, and only while the
 * inspector page is open, so it costs nothing the rest of the time. */

const TYPES = {
  6: "doc", 7: "frame", 2: "js", 4: "css", 3: "img", 21: "img", 11: "fetch", 20: "fetch",
  14: "font", 15: "media", 16: "ws", 19: "beacon",
};
const MAX = 800;
const BODY_MAX = 64 * 1024;

export const ComixNetInspector = {
  _watch: new Map(), // top browsingContext id -> { entries, listeners:Set }
  _on: false,

  watch(bcId, fn) {
    let w = this._watch.get(bcId);
    if (!w) { w = { entries: [], listeners: new Set() }; this._watch.set(bcId, w); }
    w.listeners.add(fn);
    this._observe(true);
    return {
      entries: w.entries,
      stop: () => {
        w.listeners.delete(fn);
        if (!w.listeners.size) this._watch.delete(bcId);
        if (!this._watch.size) this._observe(false);
      },
      clear: () => { w.entries.length = 0; },
    };
  },

  _observe(on) {
    if (on === this._on) return;
    this._on = on;
    for (const t of ["http-on-modify-request", "http-on-stop-request"]) {
      if (on) Services.obs.addObserver(this, t);
      else try { Services.obs.removeObserver(this, t); } catch {}
    }
  },

  _pending: new WeakMap(), // channel -> entry (between request and stop)

  observe(subject, topic) {
    let ch;
    try { ch = subject.QueryInterface(Ci.nsIHttpChannel); } catch { return; }
    let topId = 0;
    try { topId = ch.loadInfo?.browsingContext?.top?.id || 0; } catch {}
    const w = this._watch.get(topId);
    if (!w) return;
    if (topic === "http-on-modify-request") {
      const e = this._start(ch);
      this._pending.set(ch, e);
      w.entries.push(e);
      if (w.entries.length > MAX) w.entries.shift();
      for (const fn of w.listeners) try { fn("add", e); } catch {}
    } else {
      let e = this._pending.get(ch);
      if (!e) { e = this._start(ch); w.entries.push(e); for (const fn of w.listeners) try { fn("add", e); } catch {} }
      this._finish(ch, e);
      for (const fn of w.listeners) try { fn("update", e); } catch {}
    }
  },

  _id: 0,
  _start(ch) {
    const e = {
      id: ++this._id, method: ch.requestMethod, url: ch.URI.spec, type: "other",
      status: 0, statusText: "", size: 0, time: 0, started: Date.now(), done: false,
      reqHeaders: [], resHeaders: [], body: "", remote: "", fromCache: false,
    };
    try { e.type = TYPES[ch.loadInfo.externalContentPolicyType] || "other"; } catch {}
    try { ch.visitRequestHeaders({ visitHeader: (k, v) => e.reqHeaders.push([k, v]) }); } catch {}
    e.body = this._body(ch);
    return e;
  },

  _finish(ch, e) {
    e.done = true;
    try { e.status = ch.responseStatus; e.statusText = ch.responseStatusText; } catch { e.status = 0; e.statusText = "Failed"; }
    try { e.resHeaders = []; ch.visitResponseHeaders({ visitHeader: (k, v) => e.resHeaders.push([k, v]) }); } catch {}
    // request headers again: some (cookies, auth) are only added after the first observer
    try { const rh = []; ch.visitRequestHeaders({ visitHeader: (k, v) => rh.push([k, v]) }); if (rh.length) e.reqHeaders = rh; } catch {}
    try { e.size = ch.decodedBodySize || ch.transferSize || 0; e.transfer = ch.transferSize || 0; } catch {}
    try { e.fromCache = ch.QueryInterface(Ci.nsICacheInfoChannel).isFromCache(); } catch {}
    try { const hc = ch.QueryInterface(Ci.nsIHttpChannelInternal); e.remote = hc.remoteAddress + (hc.remotePort ? ":" + hc.remotePort : ""); } catch {}
    try {
      const tc = ch.QueryInterface(Ci.nsITimedChannel);
      const a = tc.asyncOpenTime || tc.channelCreationTime, z = tc.responseEndTime || tc.responseStartTime;
      if (a && z) e.time = Math.max(0, Math.round((z - a) / 1000));
      const ms = (s, f) => (s && f ? Math.max(0, Math.round((f - s) / 1000)) : 0);
      e.timing = {
        dns: ms(tc.domainLookupStartTime, tc.domainLookupEndTime),
        connect: ms(tc.connectStartTime, tc.connectEndTime),
        wait: ms(tc.requestStartTime, tc.responseStartTime),
        download: ms(tc.responseStartTime, tc.responseEndTime),
      };
    } catch {}
    if (!e.time) e.time = Date.now() - e.started;
    if (!e.status && Components.isSuccessCode(ch.status) === false) e.statusText = "Failed";
  },

  _body(ch) {
    try {
      const up = ch.QueryInterface(Ci.nsIUploadChannel);
      const s = up.uploadStream;
      if (!s) return "";
      const seek = s.QueryInterface(Ci.nsISeekableStream);
      seek.seek(Ci.nsISeekableStream.NS_SEEK_SET, 0);
      const sis = Cc["@mozilla.org/scriptableinputstream;1"].createInstance(Ci.nsIScriptableInputStream);
      sis.init(s);
      const txt = sis.read(Math.min(s.available(), BODY_MAX));
      seek.seek(Ci.nsISeekableStream.NS_SEEK_SET, 0);
      // a multiplexed upload stream starts with its own headers: keep only the body
      const i = txt.indexOf("\r\n\r\n");
      return /^[\w-]+:/.test(txt) && i > 0 ? txt.slice(i + 4) : txt;
    } catch { return ""; }
  },
};
