/* Comix Turbo downloads (v1.7) — Developed by rotexit (rotexit.com)
 *
 * IDM-style accelerated downloads: the file is split into parts that download at
 * the same time over several connections (HTTP Range requests), each written to
 * its own part file, then joined. Pause keeps the parts; resume continues from
 * where each part stopped. If the server can't send parts, one connection is used.
 * Prefs: comix.turbo.parts (default 8), comix.turbo.limitKBps (0 = no limit),
 * comix.turbo.folders (sort into Video/Music/… subfolders, default true). */

import { setTimeout, clearTimeout } from "resource://gre/modules/Timer.sys.mjs";

const CATS = [
  ["Video", /\.(mp4|mkv|webm|avi|mov|wmv|flv|m4v|3gp)$/i],
  ["Music", /\.(mp3|wav|flac|aac|ogg|m4a|opus|wma)$/i],
  ["Pictures", /\.(jpe?g|png|gif|webp|avif|bmp|svg|heic|tiff?)$/i],
  ["Documents", /\.(pdf|docx?|xlsx?|pptx?|txt|rtf|odt|ods|odp|csv|epub)$/i],
  ["Compressed", /\.(zip|rar|7z|tar|gz|bz2|xz|iso)$/i],
  ["Programs", /\.(exe|msi|msix|appx|apk|dmg|deb|rpm)$/i],
];
const MERGE_CHUNK = 8 * 1024 * 1024;
const STORE = "comix.turbo.jobs";

function sanitize(name) {
  return (name || "download").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/^\.+/, "").slice(0, 180) || "download";
}
function nameFrom(url, disposition) {
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition || "");
  if (m) { try { return sanitize(decodeURIComponent(m[1])); } catch { return sanitize(m[1]); } }
  try { return sanitize(decodeURIComponent(new URL(url).pathname.split("/").pop())); } catch { return "download"; }
}

class Job {
  constructor(data) {
    Object.assign(this, { id: "", url: "", name: "", dir: "", target: "", size: 0, ranges: false,
      parts: [], state: "queued", error: "", added: Date.now(), done: 0, speed: 0 }, data);
    this._ctrls = [];
    this._samples = [];
  }
  get received() { return this.parts.reduce((s, p) => s + p.got, 0); }
  get progress() { return this.size ? Math.min(100, Math.floor((this.received / this.size) * 100)) : 0; }
  toJSON() {
    const { id, url, name, dir, target, size, ranges, parts, state, error, added, done } = this;
    return { id, url, name, dir, target, size, ranges, parts, state: state === "running" ? "paused" : state, error, added, done };
  }
}

export const ComixTurbo = {
  jobs: [],
  _listeners: new Set(),
  _loaded: false,

  load() {
    if (this._loaded) return;
    this._loaded = true;
    try { this.jobs = JSON.parse(Services.prefs.getStringPref(STORE, "[]")).map(d => new Job(d)); } catch { this.jobs = []; }
  },
  save() {
    Services.prefs.setStringPref(STORE, JSON.stringify(this.jobs.slice(-100)));
  },
  on(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); },
  _emit(job) { for (const fn of this._listeners) { try { fn(job); } catch (e) { console.error(e); } } },

  get partCount() { return Math.min(16, Math.max(1, Services.prefs.getIntPref("comix.turbo.parts", 8))); },
  get limit() { return Math.max(0, Services.prefs.getIntPref("comix.turbo.limitKBps", 0)) * 1024; },

  async _downloadsDir() {
    const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
    return Downloads.getPreferredDownloadsDirectory();
  },

  /** Adds a URL and starts it. Returns the job. */
  async add(url, name = "") {
    this.load();
    if (!/^https?:\/\//i.test(url)) throw new Error("Only http and https links can be downloaded.");
    const job = new Job({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), url, name });
    this.jobs.push(job);
    this._emit(job);
    this._start(job).catch(e => this._fail(job, e));
    return job;
  },

  async _probe(job) {
    // Ask for the first byte: tells us the size, the file name and whether parts work.
    const res = await fetch(job.url, { headers: { Range: "bytes=0-0" }, redirect: "follow", credentials: "include" });
    const cr = res.headers.get("Content-Range");
    const total = cr ? parseInt(cr.split("/")[1], 10) : parseInt(res.headers.get("Content-Length") || "0", 10);
    job.ranges = res.status === 206 && !!total;
    job.size = total || 0;
    if (!job.name) job.name = nameFrom(res.url || job.url, res.headers.get("Content-Disposition"));
    try { await res.body?.cancel(); } catch {}
  },

  async _start(job) {
    if (!job.size && !job.parts.length) await this._probe(job);
    if (!job.dir) {
      let dir = await this._downloadsDir();
      if (Services.prefs.getBoolPref("comix.turbo.folders", true)) {
        const cat = CATS.find(([, re]) => re.test(job.name));
        if (cat) { dir = PathUtils.join(dir, cat[0]); await IOUtils.makeDirectory(dir, { ignoreExisting: true }); }
      }
      job.dir = dir;
      // don't overwrite an existing file: "name (2).ext"
      let target = PathUtils.join(dir, job.name), n = 1;
      const dot = job.name.lastIndexOf(".");
      while (await IOUtils.exists(target)) {
        n++;
        target = PathUtils.join(dir, dot > 0 ? `${job.name.slice(0, dot)} (${n})${job.name.slice(dot)}` : `${job.name} (${n})`);
      }
      job.target = target;
    }
    if (!job.parts.length) {
      const count = job.ranges && job.size > 2 * 1024 * 1024 ? this.partCount : 1;
      const each = job.size ? Math.ceil(job.size / count) : 0;
      for (let i = 0; i < count; i++) {
        const from = i * each;
        const to = job.size ? Math.min(job.size - 1, from + each - 1) : -1;
        job.parts.push({ from, to, got: 0, file: `${job.target}.part${i}` });
      }
    }
    job.state = "running";
    job.error = "";
    this.save();
    this._emit(job);
    this._ticker(job);
    await Promise.all(job.parts.map((p, i) => this._part(job, p, i)));
    if (job.state !== "running") return;
    await this._merge(job);
  },

  async _part(job, p, i) {
    const len = p.to >= 0 ? p.to - p.from + 1 : Infinity;
    if (p.got >= len) return;
    const ctrl = new AbortController();
    job._ctrls[i] = ctrl;
    const headers = job.ranges ? { Range: `bytes=${p.from + p.got}-${p.to}` } : {};
    if (!job.ranges && p.got) { p.got = 0; await IOUtils.remove(p.file, { ignoreAbsent: true }); }
    const res = await fetch(job.url, { headers, signal: ctrl.signal, redirect: "follow", credentials: "include" });
    if (!res.ok) throw new Error(`The server answered ${res.status}`);
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      await IOUtils.write(p.file, value, { mode: "appendOrCreate" });
      p.got += value.byteLength;
      job._samples.push([Date.now(), value.byteLength]);
      const limit = this.limit;
      if (limit) {
        // simple speed limit: wait long enough that this part stays at its share
        const share = limit / job.parts.filter(x => x.got < (x.to >= 0 ? x.to - x.from + 1 : Infinity)).length;
        await new Promise(r => setTimeout(r, (value.byteLength / share) * 1000));
      }
    }
    if (!job.size) job.size = p.got;
  },

  _ticker(job) {
    const tick = () => {
      if (job.state !== "running") { job.speed = 0; this._emit(job); return; }
      const now = Date.now();
      job._samples = job._samples.filter(([t]) => now - t < 3000);
      job.speed = job._samples.reduce((s, [, b]) => s + b, 0) / 3;
      this._emit(job);
      job._timer = setTimeout(tick, 500);
    };
    tick();
  },

  async _merge(job) {
    job.state = "joining";
    this._emit(job);
    await IOUtils.remove(job.target, { ignoreAbsent: true });
    for (const p of job.parts) {
      const size = (await IOUtils.stat(p.file)).size;
      for (let off = 0; off < size; off += MERGE_CHUNK) {
        const chunk = await IOUtils.read(p.file, { offset: off, maxBytes: Math.min(MERGE_CHUNK, size - off) });
        await IOUtils.write(job.target, chunk, { mode: "appendOrCreate" });
      }
      await IOUtils.remove(p.file, { ignoreAbsent: true });
    }
    job.state = "done";
    job.done = Date.now();
    job.speed = 0;
    this.save();
    this._emit(job);
  },

  _fail(job, e) {
    if (job.state === "paused" || job.state === "canceled") return;
    job.state = "failed";
    job.error = String(e?.message || e);
    this.save();
    this._emit(job);
  },

  pause(job) {
    if (job.state !== "running") return;
    job.state = "paused";
    for (const c of job._ctrls) c?.abort();
    this.save();
    this._emit(job);
  },
  resume(job) {
    if (!["paused", "failed"].includes(job.state)) return;
    this._start(job).catch(e => this._fail(job, e));
  },
  async cancel(job) {
    const wasRunning = job.state === "running";
    job.state = "canceled";
    for (const c of job._ctrls) c?.abort();
    if (wasRunning) await new Promise(r => setTimeout(r, 200));
    for (const p of job.parts) await IOUtils.remove(p.file, { ignoreAbsent: true });
    this.remove(job);
  },
  remove(job) {
    this.jobs = this.jobs.filter(j => j !== job);
    this.save();
    this._emit(null);
  },
  open(job) { try { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(job.target); f.launch(); } catch (e) { console.error(e); } },
  reveal(job) { try { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(job.target); f.reveal(); } catch (e) { console.error(e); } },
};
