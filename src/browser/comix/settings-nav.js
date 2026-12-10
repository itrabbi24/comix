/* v1.7.7 about:comix navigation + search (user: the settings page got too long).
 * Builds a side menu from the cards' <h2> titles, grouped by topic, and a search box
 * that hides the cards that don't match. Developed by rotexit (rotexit.com)
 * Privileged page: build every element with createElement (innerHTML drops <button>). */
"use strict";
(() => {
  const GROUPS = [
    ["General", ["How you use Comix", "Themes", "Look & layout", "Language / ভাষা", "Profiles"]],
    ["Speed & memory", ["Memory", "Tab Sleep", "RAM Guard", "Data Saver", "Light Profiles", "Data use"]],
    ["Privacy & security", ["Browser lock", "Ad Blocker", "Privacy", "Privacy Report", "Cookie popups", "Secure DNS", "Site permissions"]],
    ["Tools", ["Keyboard shortcuts", "Focus Mode", "Dark pages", "Handy extras", "Bookmark check", "Backup & restore"]],
    ["Developer", ["For developers", "Request rules"]],
    ["About", ["Updates", "About Comix"]],
  ];
  const main = document.querySelector("main");
  if (!main) return;
  const cards = [...main.querySelectorAll(":scope > section.card")];
  const titleOf = c => c.querySelector("h2")?.textContent.trim() || "";
  const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // ids get a "cx-" prefix: a plain slug ("themes") clashed with ids already in the page (div#themes)
  cards.forEach((c, i) => { if (!c.id) c.id = "cx-" + (slug(titleOf(c)) || "card-" + i); });
  const byTitle = new Map(cards.map(c => [titleOf(c), c]));

  const mk = (tag, props = {}, ...kids) => { const n = document.createElement(tag); Object.assign(n, props); n.append(...kids); return n; };

  const search = mk("input", { type: "search", id: "cx-search", placeholder: "Search settings", autocomplete: "off" });
  search.setAttribute("aria-label", "Search settings");
  const nav = mk("nav", { id: "cx-nav" }, mk("div", { className: "cx-search" }, search));
  nav.setAttribute("aria-label", "Comix settings sections");
  const links = new Map();
  const used = new Set();
  const addGroup = (name, items) => {
    const list = mk("ul");
    for (const card of items) {
      used.add(card);
      const a = mk("a", { href: "#" + card.id, textContent: titleOf(card) });
      if (card.classList.contains("dev-only")) a.classList.add("dev-only");
      links.set(card, a);
      list.append(mk("li", {}, a));
    }
    if (!items.length) return;
    nav.append(mk("div", { className: "cx-group" }, mk("h3", { textContent: name }), list));
    // v1.7.7 fix (user: "settings are not in sequence, the sidebar jumps while scrolling"):
    // move the cards on the page into the same order as the menu, under a group heading.
    const head = mk("h2", { className: "cx-ghead", textContent: name });
    head._cards = items;
    heads.push(head);
    main.append(head, ...items);
  };
  const heads = [];
  for (const [name, titles] of GROUPS) addGroup(name, titles.map(t => byTitle.get(t)).filter(Boolean));
  addGroup("More", cards.filter(c => !used.has(c))); // cards added later still show up
  document.body.prepend(nav);
  document.body.classList.add("cx-has-nav");

  // keep the "About Comix" card and anything else that isn't a card at the very end
  for (const n of [...main.children]) if (!n.matches("section.card, .cx-ghead, .cx-empty")) main.append(n);

  // highlight the card in view: the last visible card whose top has passed 30% of the window
  // (v1.7.7: replaces an IntersectionObserver that picked whichever card fired last → random jumps)
  let current = null;
  const spy = () => {
    const line = Math.min(140, window.innerHeight * 0.2); // a card counts once its top reaches the upper part of the window
    let pick = null;
    for (const c of main.querySelectorAll(":scope > section.card")) {
      if (c.hidden || c.classList.contains("cx-hide")) continue;
      if (c.getBoundingClientRect().top <= line) pick = c; else break;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      pick = [...main.querySelectorAll(":scope > section.card:not(.cx-hide):not([hidden])")].pop() || pick;
    }
    if (window.scrollY < 8) pick = null; // at the very top: the first card
    pick ||= main.querySelector(":scope > section.card:not(.cx-hide):not([hidden])");
    if (pick === current) return;
    links.get(current)?.classList.remove("on");
    current = pick;
    const a = links.get(current);
    if (a) { a.classList.add("on"); a.scrollIntoView({ block: "nearest" }); }
  };
  let raf = 0;
  window.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; spy(); }); }, { passive: true });
  window.addEventListener("resize", spy);
  spy();

  // search: match the card's text (titles, labels, notes)
  const empty = mk("p", { className: "cx-empty", hidden: true });
  main.prepend(empty);
  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    for (const c of cards) {
      const hit = !q || c.textContent.toLowerCase().includes(q);
      c.classList.toggle("cx-hide", !hit);
      links.get(c)?.parentElement.classList.toggle("cx-hide", !hit);
      if (hit) shown++;
    }
    nav.querySelectorAll(".cx-group").forEach(g => g.classList.toggle("cx-hide", !g.querySelector("li:not(.cx-hide)")));
    heads.forEach(h => h.classList.toggle("cx-hide", !h._cards.some(c => !c.classList.contains("cx-hide"))));
    spy();
    empty.hidden = shown > 0;
    empty.textContent = `Nothing found for “${search.value.trim()}”.`;
  });
  search.addEventListener("keydown", e => {
    if (e.key === "Escape") { search.value = ""; search.dispatchEvent(new Event("input")); }
    if (e.key === "Enter") main.querySelector("section.card:not(.cx-hide)")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  // Ctrl+F or / jumps to the box
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey && e.key.toLowerCase() === "f") || (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName))) {
      e.preventDefault();
      search.focus();
      search.select();
    }
  });
})();
