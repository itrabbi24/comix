/* Comix developer tools — content side (JSWindowActorChild "ComixDev").
 * Developed by rotexit (rotexit.com)
 *
 * Runs in the page's process (top-level http/https/file pages only):
 *  - counts JavaScript errors and unhandled promise rejections (roadmap 56)
 *  - Web Vitals HUD overlay: LCP, CLS, INP, FPS, requests (roadmap 55)
 *  - remembers the right-clicked element for "Copy element" (roadmap 66) */

const HUD_CSS = `
:host { all: initial; }
.hud { position: fixed; top: 10px; right: 10px; z-index: 2147483647; pointer-events: none;
  font: 600 11.5px/1.45 ui-monospace, "Cascadia Mono", Consolas, monospace; color: #F3F0FF;
  background: rgba(14, 11, 26, .86); border: 1px solid rgba(143, 130, 255, .55); border-radius: 10px;
  padding: 8px 10px; min-width: 150px; box-shadow: 0 6px 20px rgba(0, 0, 0, .35); }
.t { color: #B9AEFF; font-size: 10px; letter-spacing: .06em; margin-bottom: 3px; }
.r { display: flex; justify-content: space-between; gap: 14px; }
.good { color: #7CE0A3; } .ok { color: #FFC46B; } .bad { color: #FF7A8A; }
`;

function rate(v, good, poor) { return v == null ? "" : v <= good ? "good" : v <= poor ? "ok" : "bad"; }

export class ComixDevChild extends JSWindowActorChild {
  constructor() {
    super();
    this.errors = 0;
    this.lastError = "";
    this._target = null;
    this._hud = null;
  }

  handleEvent(event) {
    switch (event.type) {
      case "DOMContentLoaded": this._cookieBanner(); break;
      case "DOMWindowCreated": this._watchErrors(); this._userStyle(); break;
      case "contextmenu": this._target = event.composedTarget || event.target; break;
      case "pagehide": this._stopHud(); break;
    }
  }

  /* ---------- Cookie banner auto-reject (roadmap 19) ----------
   * Clicks "Reject all" / "Only necessary" on common consent popups. Never clicks
   * an "Accept" button. Watches the page for 15 s, because most banners appear late. */
  _cookieBanner() {
    if (!Services.prefs.getBoolPref("comix.cookiebanner.reject", true)) return;
    const doc = this.document, win = this.contentWindow;
    if (!doc?.body) return;
    const SELECTORS = [
      "#onetrust-reject-all-handler", ".ot-pc-refuse-all-handler",
      "#CybotCookiebotDialogBodyButtonDecline", "#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll",
      "#didomi-notice-disagree-button", ".didomi-continue-without-agreeing",
      "[data-testid='uc-deny-all-button']", "button[data-action-type='deny']",
      ".qc-cmp2-summary-buttons button[mode='secondary']",
      ".cmpboxbtnno", "#truste-consent-required", ".sp_choice_type_REJECT_ALL",
      ".fc-cta-do-not-consent", "#cookie_action_close_header_reject", ".cky-btn-reject",
      ".cmplz-btn.cmplz-deny", "#wt-cli-reject-btn", ".iubenda-cs-reject-btn",
      "button.js-reject-cookies", "[aria-label='Reject all']", "[aria-label='Decline all']",
    ];
    const WORDS = /^\s*(reject( all)?( cookies)?|decline( all)?|deny( all)?|refuse( all)?|only (necessary|essential)( cookies)?|(use )?necessary (cookies )?only|continue without accepting|সব প্রত্যাখ্যান করুন|প্রত্যাখ্যান করুন)\s*$/i;
    const CONTAINER = /cookie|consent|gdpr|privacy|cmp|banner|notice/i;
    let done = false;
    const tryClick = () => {
      if (done || !doc.body) return;
      for (const sel of SELECTORS) {
        const b = doc.querySelector(sel);
        if (b && b.offsetParent !== null) { b.click(); done = true; return; }
      }
      for (const b of doc.querySelectorAll("button, a[role='button'], [role='button'], input[type='button']")) {
        const text = (b.textContent || b.value || "").trim();
        if (text.length > 40 || !WORDS.test(text) || b.offsetParent === null) continue;
        let el = b, inBanner = false;
        for (let k = 0; el && k < 8; k++, el = el.parentElement) {
          if (CONTAINER.test((el.id || "") + " " + (typeof el.className == "string" ? el.className : ""))) { inBanner = true; break; }
        }
        if (inBanner) { b.click(); done = true; return; }
      }
    };
    tryClick();
    if (done) return;
    const mo = new win.MutationObserver(() => { tryClick(); if (done) mo.disconnect(); });
    mo.observe(doc.documentElement, { childList: true, subtree: true });
    win.setTimeout(() => mo.disconnect(), 15000);
  }

  /* ---------- Site CSS (roadmap 61): comix.userstyles = {"github.com": "css…"} ---------- */
  _userStyle() {
    let all;
    try { all = JSON.parse(Services.prefs.getStringPref("comix.userstyles", "{}")); } catch { return; }
    if (!all || !Object.keys(all).length) return;
    let host = "";
    try { host = this.document.documentURIObject.host.replace(/^www\./, ""); } catch { return; }
    const css = Object.entries(all).filter(([h]) => host === h || host.endsWith("." + h)).map(([, c]) => c).join("\n");
    if (!css) return;
    try {
      this.contentWindow.windowUtils.loadSheetUsingURIString("data:text/css;charset=utf-8," + encodeURIComponent(css),
        this.contentWindow.windowUtils.AUTHOR_SHEET);
    } catch (e) { console.error("Comix site CSS:", e); }
  }

  _watchErrors() {
    const win = this.contentWindow;
    if (!win) return;
    this.errors = 0;
    this.lastError = "";
    const bump = text => {
      this.errors++;
      this.lastError = String(text || "").slice(0, 300);
      try { this.sendAsyncMessage("ComixDev:errors", { count: this.errors, last: this.lastError }); } catch {}
    };
    win.addEventListener("error", e => {
      // resource load errors (img/script 404) bubble here too; only count script errors
      if (e.target === win || e.error || e.message) bump(e.message || e.error);
    }, { capture: true, mozSystemGroup: true });
    win.addEventListener("unhandledrejection", e => {
      let r = "";
      try { r = e.reason?.message || String(e.reason); } catch {}
      bump("Unhandled promise rejection: " + r);
    }, { mozSystemGroup: true });
  }

  receiveMessage(msg) {
    switch (msg.name) {
      case "ComixDev:getErrors": return { count: this.errors, last: this.lastError };
      case "ComixDev:hud": msg.data.on ? this._startHud() : this._stopHud(); return !!this._hud;
      case "ComixDev:element": return this._element(msg.data.mode);
      case "ComixDev:speed": return this._speed(msg.data.rate);
      case "ComixDev:inspect": return this._inspect();
    }
    return null;
  }

  /* ---------- Page report (roadmap 57 tech stack, 58 SEO, 59 accessibility) ---------- */
  _inspect() {
    const doc = this.document, win = this.contentWindow;
    if (!doc?.documentElement) return null;
    const html = doc.documentElement.outerHTML.slice(0, 400000);
    const has = re => re.test(html);
    const w = win.wrappedJSObject || win;
    const g = name => { try { return w[name] !== undefined; } catch { return false; } };
    const meta = n => doc.querySelector(`meta[name="${n}" i], meta[property="${n}" i]`)?.content || "";

    const tech = [];
    const add = (name, ok, kind) => { if (ok) tech.push({ name, kind }); };
    add("React", g("React") || !!doc.querySelector("[data-reactroot], #__next, [data-reactid]") || has(/react(-dom)?(\.production)?(\.min)?\.js/), "UI library");
    add("Next.js", !!doc.querySelector("#__next, script#__NEXT_DATA__") || g("__NEXT_DATA__"), "Framework");
    add("Vue", g("Vue") || g("__VUE__") || !!doc.querySelector("[data-v-app], [data-server-rendered]") || has(/data-v-[0-9a-f]{8}/), "UI library");
    add("Nuxt", g("__NUXT__") || !!doc.querySelector("#__nuxt"), "Framework");
    add("Angular", !!doc.querySelector("[ng-version], [ng-app], [_nghost-ng-c]") || g("ng"), "Framework");
    add("Svelte", has(/class="[^"]*svelte-[a-z0-9]+/), "UI library");
    add("SvelteKit", g("__sveltekit") || has(/__sveltekit_/), "Framework");
    add("Astro", !!doc.querySelector("astro-island, [data-astro-cid]") || has(/astro-[a-z0-9]{8}/), "Framework");
    add("Gatsby", !!doc.querySelector("#___gatsby"), "Framework");
    add("Remix", g("__remixContext"), "Framework");
    add("jQuery", g("jQuery"), "JS library");
    add("Alpine.js", g("Alpine") || !!doc.querySelector("[x-data]"), "JS library");
    add("htmx", g("htmx") || !!doc.querySelector("[hx-get], [hx-post]"), "JS library");
    add("Livewire", g("Livewire") || !!doc.querySelector("[wire\\:id]"), "Laravel");
    add("Inertia.js", !!doc.querySelector("#app[data-page]"), "Laravel");
    add("Laravel", has(/laravel_session|XSRF-TOKEN/) || doc.cookie.includes("laravel_session") || doc.cookie.includes("XSRF-TOKEN"), "Backend");
    add("WordPress", has(/wp-content|wp-includes/) || /WordPress/i.test(meta("generator")), "CMS");
    add("WooCommerce", has(/woocommerce/), "Shop");
    add("Shopify", g("Shopify") || has(/cdn\.shopify\.com/), "Shop");
    add("Drupal", g("Drupal") || /Drupal/i.test(meta("generator")), "CMS");
    add("Joomla", /Joomla/i.test(meta("generator")), "CMS");
    add("Wix", has(/static\.wixstatic\.com|wix\.com/), "Site builder");
    add("Webflow", !!doc.querySelector("html[data-wf-site]"), "Site builder");
    add("Ghost", /Ghost/i.test(meta("generator")), "CMS");
    add("Hugo", /Hugo/i.test(meta("generator")), "Static site");
    add("Tailwind CSS", has(/class="[^"]*\b(?:flex|grid)\b[^"]*\b(?:px|py|mt|mb|gap|text)-[0-9]/) && has(/\b(?:sm|md|lg):[a-z]/), "CSS");
    add("Bootstrap", has(/bootstrap(\.min)?\.(css|js)/) || !!doc.querySelector(".container .row .col, .navbar-expand-lg"), "CSS");
    add("Bulma", has(/bulma(\.min)?\.css/), "CSS");
    add("Font Awesome", has(/font-?awesome|fa-solid|fa-brands/), "Icons");
    add("Google Analytics", g("gtag") || g("ga") || has(/googletagmanager\.com|google-analytics\.com/), "Analytics");
    add("Google Tag Manager", g("google_tag_manager"), "Analytics");
    add("Facebook Pixel", g("fbq"), "Analytics");
    add("Cloudflare", has(/cdn-cgi\//), "CDN");
    add("Vite", !!doc.querySelector("script[type=module][src*='/@vite/'], script[src*='/assets/index-']"), "Build tool");
    add("webpack", g("webpackJsonp") || Object.keys(w).some(k => k.startsWith("webpackChunk")), "Build tool");
    add("Service worker", !!win.navigator.serviceWorker?.controller, "PWA");
    add("Web app manifest", !!doc.querySelector("link[rel=manifest]"), "PWA");

    const title = doc.title || "";
    const desc = meta("description");
    const h1 = [...doc.querySelectorAll("h1")].map(h => h.textContent.trim().slice(0, 120));
    const seo = {
      title, titleLen: title.length,
      description: desc, descLen: desc.length,
      canonical: doc.querySelector("link[rel=canonical]")?.href || "",
      robots: meta("robots"),
      lang: doc.documentElement.lang || "",
      viewport: meta("viewport"),
      h1,
      og: { title: meta("og:title"), description: meta("og:description"), image: meta("og:image"), url: meta("og:url"), site: meta("og:site_name") },
      twitter: meta("twitter:card"),
      favicon: doc.querySelector("link[rel~=icon]")?.href || "",
      url: doc.location.href,
      host: doc.location.host,
    };

    const issues = [];
    const sel = el => el.localName + (el.id ? "#" + el.id : "") + (el.classList?.length ? "." + [...el.classList].slice(0, 2).join(".") : "");
    const push = (level, text, els = []) => issues.push({ level, text, count: els.length || 1, examples: els.slice(0, 4).map(sel) });
    const vis = el => el.getClientRects().length > 0;
    if (!doc.documentElement.lang) push("error", "The page has no lang attribute on <html>.");
    if (!title) push("error", "The page has no <title>.");
    const noAlt = [...doc.querySelectorAll("img:not([alt])")].filter(vis);
    if (noAlt.length) push("error", "Images without alt text", noAlt);
    const noName = [...doc.querySelectorAll("button, a[href], [role=button]")].filter(el => vis(el) &&
      !(el.textContent.trim() || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title") || el.querySelector("img[alt]:not([alt=''])")));
    if (noName.length) push("error", "Buttons or links with no text or label", noName);
    const inputs = [...doc.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea")].filter(el => vis(el) &&
      !(el.labels?.length || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title")));
    if (inputs.length) push("error", "Form fields without a label", inputs);
    if (!h1.length) push("warn", "No <h1> heading on the page.");
    if (h1.length > 1) push("warn", `${h1.length} <h1> headings — usually one is best.`);
    let lastLevel = 0, skipped = [];
    for (const h of doc.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
      const lv = Number(h.localName[1]);
      if (lastLevel && lv > lastLevel + 1) skipped.push(h);
      lastLevel = lv;
    }
    if (skipped.length) push("warn", "Heading levels skip (for example h2 → h4)", skipped);
    if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/i.test(seo.viewport)) push("warn", "Zoom is turned off in the viewport tag; people with low vision can't zoom.");
    const ids = {}, dup = [];
    for (const el of doc.querySelectorAll("[id]")) { if (ids[el.id]) dup.push(el); ids[el.id] = 1; }
    if (dup.length) push("warn", "Duplicate id values", dup);
    const blank = [...doc.querySelectorAll("a[target=_blank]:not([rel~=noopener]):not([rel~=noreferrer])")];
    if (blank.length) push("info", "Links that open a new tab without rel=noopener", blank);
    const autoplay = [...doc.querySelectorAll("video[autoplay]:not([muted]), audio[autoplay]")];
    if (autoplay.length) push("warn", "Media that plays sound by itself", autoplay);
    // low contrast: sample visible text elements
    const lum = c => { const m = c.match(/\d+(\.\d+)?/g); if (!m) return null;
      const [r, g2, b] = m.slice(0, 3).map(v => { v = v / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g2 + 0.0722 * b; };
    const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = win.getComputedStyle(e).backgroundColor; const a = c.match(/[\d.]+\)$/); if (c !== "rgba(0, 0, 0, 0)" && !(a && parseFloat(a[0]) < 0.5)) return c; } return "rgb(255, 255, 255)"; };
    const low = [];
    let checked = 0;
    for (const el of doc.querySelectorAll("p, span, a, li, td, label, button, h1, h2, h3, h4")) {
      if (checked > 400) break;
      if (!vis(el) || ![...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) continue;
      checked++;
      const cs = win.getComputedStyle(el);
      const L1 = lum(cs.color), L2 = lum(bgOf(el));
      if (L1 == null || L2 == null) continue;
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
      if (ratio < (big ? 3 : 4.5)) low.push(el);
    }
    if (low.length) push("warn", "Text with low colour contrast", low);

    const perf = win.performance.getEntriesByType("navigation")[0];
    const res = win.performance.getEntriesByType("resource");
    const stats = {
      requests: res.length + 1,
      transferKB: Math.round((res.reduce((n, r) => n + (r.transferSize || 0), 0) + (perf?.transferSize || 0)) / 1024),
      domNodes: doc.getElementsByTagName("*").length,
      scripts: doc.scripts.length,
      stylesheets: doc.styleSheets.length,
      images: doc.images.length,
      loadMs: perf ? Math.round(perf.loadEventEnd || perf.domComplete) : null,
      domReadyMs: perf ? Math.round(perf.domContentLoadedEventEnd) : null,
    };
    return { tech, seo, issues, stats, when: Date.now() };
  }

  /* ---------- Video speed (roadmap 48) ----------
   * Sets the speed of every video/audio on the page, and of ones that start later. */
  _speed(rate) {
    const doc = this.document;
    if (!doc) return 0;
    this._rate = rate;
    let n = 0;
    for (const m of doc.querySelectorAll("video, audio")) { m.playbackRate = rate; n++; }
    if (!this._speedHooked) {
      this._speedHooked = true;
      doc.addEventListener("play", e => {
        if (this._rate && e.target?.playbackRate !== undefined && e.target.playbackRate !== this._rate) e.target.playbackRate = this._rate;
      }, { capture: true, mozSystemGroup: true });
    }
    return n;
  }

  /* ---------- Copy element (HTML / CSS / rectangle for the image) ---------- */
  _element(mode) {
    const el = this._target;
    if (!el || !el.isConnected) return null;
    if (mode === "html") return { text: el.outerHTML };
    if (mode === "css") {
      const cs = this.contentWindow.getComputedStyle(el);
      const keep = ["display", "position", "top", "right", "bottom", "left", "width", "height", "margin", "padding",
        "box-sizing", "flex", "flex-direction", "flex-wrap", "justify-content", "align-items", "gap", "grid-template-columns",
        "grid-template-rows", "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "text-align",
        "text-transform", "color", "background-color", "background-image", "border", "border-radius", "box-shadow",
        "opacity", "transform", "transition", "overflow", "z-index", "cursor"];
      const skip = new Set(["none", "normal", "auto", "0px", "static", "visible", "rgba(0, 0, 0, 0)", "0px none rgb(0, 0, 0)", "1", "start", "stretch"]);
      const lines = [];
      for (const p of keep) {
        const v = cs.getPropertyValue(p);
        if (v && !skip.has(v)) lines.push(`  ${p}: ${v};`);
      }
      const sel = el.localName + (el.id ? "#" + el.id : "") + (el.classList.length ? "." + [...el.classList].join(".") : "");
      return { text: `${sel} {\n${lines.join("\n")}\n}` };
    }
    if (mode === "rect") {
      const r = el.getBoundingClientRect();
      const w = this.contentWindow;
      return { x: r.left + w.scrollX, y: r.top + w.scrollY, width: r.width, height: r.height, dpr: w.devicePixelRatio };
    }
    return null;
  }

  /* ---------- Web Vitals HUD ---------- */
  _startHud() {
    if (this._hud) return;
    const doc = this.document, win = this.contentWindow;
    if (!doc?.documentElement) return;
    const host = doc.createElement("comix-hud");
    const root = host.attachShadow({ mode: "closed" });
    const style = doc.createElement("style");
    style.textContent = HUD_CSS;
    const box = doc.createElement("div");
    box.className = "hud";
    root.append(style, box);
    doc.documentElement.append(host);
    const st = { lcp: null, cls: 0, inp: null, fps: 0, frames: 0, t0: win.performance.now(), raf: 0, obs: [], timer: 0 };
    this._hud = { host, box, st };

    const observe = (type, cb, extra = {}) => {
      try {
        const o = new win.PerformanceObserver(list => { for (const e of list.getEntries()) cb(e); });
        o.observe(Object.assign({ type, buffered: true }, extra));
        st.obs.push(o);
      } catch {}
    };
    observe("largest-contentful-paint", e => { st.lcp = e.startTime; });
    observe("layout-shift", e => { if (!e.hadRecentInput) st.cls += e.value; });
    observe("event", e => { if (e.interactionId) st.inp = Math.max(st.inp || 0, e.duration); }, { durationThreshold: 16 });

    const tick = now => {
      if (!this._hud) return;
      st.frames++;
      if (now - st.t0 >= 1000) { st.fps = Math.round(st.frames * 1000 / (now - st.t0)); st.frames = 0; st.t0 = now; }
      st.raf = win.requestAnimationFrame(tick);
    };
    st.raf = win.requestAnimationFrame(tick);
    const paint = () => {
      if (!this._hud) return;
      const reqs = win.performance.getEntriesByType("resource").length + 1;
      const ms = v => (v == null ? "–" : Math.round(v) + " ms");
      const row = (k, v, cls) => `<div class="r"><span>${k}</span><span class="${cls}">${v}</span></div>`;
      box.innerHTML = `<div class="t">COMIX · WEB VITALS</div>` +
        row("LCP", ms(st.lcp), rate(st.lcp, 2500, 4000)) +
        row("CLS", st.cls.toFixed(3), rate(st.cls, 0.1, 0.25)) +
        row("INP", ms(st.inp), rate(st.inp, 200, 500)) +
        row("FPS", st.fps || "–", st.fps ? (st.fps >= 50 ? "good" : st.fps >= 30 ? "ok" : "bad") : "") +
        row("Requests", reqs, "") +
        row("JS errors", this.errors, this.errors ? "bad" : "good");
    };
    paint();
    st.timer = win.setInterval(paint, 500);
  }

  _stopHud() {
    const h = this._hud;
    if (!h) return;
    this._hud = null;
    try { h.st.obs.forEach(o => o.disconnect()); } catch {}
    try { this.contentWindow?.cancelAnimationFrame(h.st.raf); this.contentWindow?.clearInterval(h.st.timer); } catch {}
    h.host.remove();
  }

  didDestroy() { this._stopHud(); }
}
