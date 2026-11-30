/* Comix page translations — Bangla for Comix's own pages (about:comix, New Tab,
 * Welcome, Downloads, Focus). Developed by Rotexit (rotexit.com)
 *
 * When the app language is Bangla, text nodes and placeholder/aria-label/title
 * attributes whose English text is in the table below are swapped for Bangla.
 * Text added later by page scripts is translated too (MutationObserver).
 * To add a string: put the exact English text (trimmed) as the key. */
"use strict";

(function () {
  let lang = "en";
  try { lang = Services.locale.appLocaleAsBCP47; } catch { lang = navigator.language || "en"; }
  if (!/^bn\b/.test(lang)) return;
  document.documentElement.lang = "bn";

  const T = {
    // ---- shared ----
    "Comix Settings": "Comix সেটিংস",
    "Developed by": "তৈরি করেছে",
    "· Developed by": "· তৈরি করেছে",
    "Settings": "সেটিংস",
    "Focus Mode": "ফোকাস মোড",
    "End focus": "ফোকাস শেষ করুন",
    "Downloads": "ডাউনলোড",
    // ---- welcome ----
    "Fast, light and private. Twelve themes, one calm browser.": "দ্রুত, হালকা আর প্রাইভেট। বারোটা থিম, একটা শান্ত ব্রাউজার।",
    "Light on RAM": "কম RAM লাগে",
    "Idle tabs sleep automatically.": "অব্যবহৃত ট্যাব নিজে থেকেই ঘুমিয়ে যায়।",
    "Private by default": "শুরু থেকেই প্রাইভেট",
    "Strict tracker blocking, no telemetry.": "কড়া ট্র্যাকার ব্লকিং, কোনো টেলিমেট্রি নেই।",
    "Ad blocker built in": "বিল্ট-ইন অ্যাড ব্লকার",
    "Pages load faster and use less data.": "পেজ দ্রুত খোলে, ডেটাও কম খরচ হয়।",
    "Ctrl+K does it all": "Ctrl+K দিয়েই সব",
    "Tabs, history, themes and commands in one box.": "ট্যাব, হিস্ট্রি, থিম আর কমান্ড — এক বক্সে।",
    "Workspaces & Focus": "ওয়ার্কস্পেস ও ফোকাস",
    "Separate tab sets, and a timer that blocks distractions.": "আলাদা আলাদা ট্যাবের সেট, আর মনোযোগ নষ্ট করা সাইট আটকানোর টাইমার।",
    "Made for developers": "ডেভেলপারদের জন্য",
    "JSON, JWT, Base64, user agents and localhost in Ctrl+K.": "JSON, JWT, Base64, ইউজার এজেন্ট আর localhost — সব Ctrl+K-এ।",
    "Start browsing": "ব্রাউজিং শুরু করুন",
    "Welcome to Comix": "Comix-এ স্বাগতম",
    // ---- new tab ----
    "New Tab": "নতুন ট্যাব",
    "Hello": "হ্যালো",
    "Good morning": "শুভ সকাল",
    "Good afternoon": "শুভ বিকেল",
    "Good evening": "শুভ সন্ধ্যা",
    "Good night": "শুভ রাত্রি",
    "File moved or deleted": "ফাইল সরানো বা মুছে ফেলা হয়েছে",
    "Failed": "ব্যর্থ হয়েছে",
    "Failed · blocked for your safety": "ব্যর্থ · আপনার নিরাপত্তার জন্য আটকানো হয়েছে",
    "Canceled": "বাতিল হয়েছে",
    "That doesn't look like a link.": "এটা লিংক বলে মনে হচ্ছে না।",
    "Only http, https and ftp links can be downloaded.": "শুধু http, https আর ftp লিংক ডাউনলোড করা যায়।",
    "Couldn't start that download.": "ডাউনলোডটা শুরু করা গেল না।",
    "Focus time is over": "ফোকাসের সময় শেষ",
    "Edit shortcuts": "শর্টকাট বদলান",
    "Add": "যোগ করুন",
    "Name": "নাম",
    "ads blocked": "অ্যাড ব্লক হয়েছে",
    "memory in use": "মেমরি ব্যবহার হচ্ছে",
    "tabs sleeping": "ট্যাব ঘুমিয়ে আছে",
    "Search or type a web address": "সার্চ করুন বা ওয়েব ঠিকানা লিখুন",
    "Shortcuts": "শর্টকাট",
    "Shortcut name": "শর্টকাটের নাম",
    "Shortcut address": "শর্টকাটের ঠিকানা",
    "Comix at a glance": "এক নজরে Comix",
    // ---- downloads ----
    "Comix Downloads": "Comix ডাউনলোড",
    "Comix Downloads · Developed by": "Comix ডাউনলোড · তৈরি করেছে",
    "All": "সব",
    "In progress": "চলছে",
    "Documents": "ডকুমেন্ট",
    "Images": "ছবি",
    "Videos": "ভিডিও",
    "Music": "গান",
    "Archives": "আর্কাইভ",
    "Programs": "প্রোগ্রাম",
    "Download": "ডাউনলোড",
    "Pause all": "সব থামান",
    "Resume all": "সব চালু করুন",
    "Clear finished": "শেষ হওয়াগুলো সরান",
    "Open downloads folder": "ডাউনলোড ফোল্ডার খুলুন",
    "No downloads here yet.": "এখনো কোনো ডাউনলোড নেই।",
    "total speed": "মোট স্পিড",
    "Search downloads": "ডাউনলোড খুঁজুন",
    "Paste a link to download…": "ডাউনলোডের লিংক পেস্ট করুন…",
    "Link to download": "ডাউনলোডের লিংক",
    "Pause": "থামান",
    "Resume": "চালু করুন",
    "Cancel": "বাতিল",
    "Retry": "আবার চেষ্টা করুন",
    "Open": "খুলুন",
    "Show in folder": "ফোল্ডারে দেখান",
    "Remove": "সরান",
    // ---- focus ----
    "Stay focused": "মনোযোগ ধরে রাখুন",
    "This site is paused while Focus Mode is on.": "ফোকাস মোড চালু থাকায় এই সাইটটা বন্ধ আছে।",
    "Start a focus session. These sites won't open until the time is up:": "ফোকাস সেশন শুরু করুন। সময় শেষ না হওয়া পর্যন্ত এই সাইটগুলো খুলবে না:",
    "25 minutes": "২৫ মিনিট",
    "50 minutes": "৫০ মিনিট",
    "90 minutes": "৯০ মিনিট",
    "End focus now": "এখনই ফোকাস শেষ করুন",
    "Open a new tab page": "নতুন ট্যাব খুলুন",
    "Sites to block, separated by commas": "যে সাইটগুলো আটকাবেন, কমা দিয়ে আলাদা করে",
    // ---- about:comix ----
    "Extra features made for Comix. All other settings are in": "Comix-এর নিজের বাড়তি ফিচার। বাকি সব সেটিংস আছে",
    "Memory": "মেমরি",
    "RAM used by Comix": "Comix যত RAM ব্যবহার করছে",
    "Open tabs": "খোলা ট্যাব",
    "Sleeping tabs": "ঘুমন্ত ট্যাব",
    "Processes": "প্রসেস",
    "Sleep all background tabs now": "পেছনের সব ট্যাব এখনই ঘুম পাড়ান",
    "See per-tab details": "প্রতিটা ট্যাবের বিস্তারিত দেখুন",
    "Themes": "থিম",
    "Pick a look. Dark themes on the left, light on the right.": "একটা লুক বেছে নিন। বাঁয়ে ডার্ক থিম, ডানে লাইট।",
    "Profiles": "প্রোফাইল",
    "Keep work, home and other people separate. Each profile has its own tabs, history, passwords and theme, and opens in its own window.": "অফিস, বাসা আর অন্য মানুষদের আলাদা রাখুন। প্রতিটা প্রোফাইলের নিজস্ব ট্যাব, হিস্ট্রি, পাসওয়ার্ড আর থিম থাকে, আর আলাদা উইন্ডোতে খোলে।",
    "New profile": "নতুন প্রোফাইল",
    "Manage profiles": "প্রোফাইল সামলান",
    "Ad Blocker": "অ্যাড ব্লকার",
    "Ads blocked this session": "এই সেশনে ব্লক হওয়া অ্যাড",
    "Ads blocked in total": "মোট ব্লক হওয়া অ্যাড",
    "Block ads": "অ্যাড ব্লক করুন",
    "Stops ads from known ad networks before they load, so pages open faster and use less data and memory.": "পরিচিত অ্যাড নেটওয়ার্কের অ্যাড লোড হওয়ার আগেই আটকায়, তাই পেজ দ্রুত খোলে আর ডেটা ও মেমরি কম লাগে।",
    "Allowed sites": "অনুমতি দেওয়া সাইট",
    "Ads are not blocked on these sites. Add a site you want to support, or one that doesn't work with ads blocked.": "এই সাইটগুলোতে অ্যাড ব্লক হয় না। যে সাইটকে সাপোর্ট করতে চান, বা অ্যাড ব্লক করলে যেটা ঠিকমতো চলে না, সেটা যোগ করুন।",
    "Allow ads on this site": "এই সাইটে অ্যাড চলতে দিন",
    "Tab Sleep": "ট্যাব স্লিপ",
    "Put unused tabs to sleep": "অব্যবহৃত ট্যাব ঘুম পাড়ান",
    "Frees their memory. A sleeping tab reloads when you click it. Pinned tabs and tabs playing sound never sleep.": "এতে মেমরি খালি হয়। ঘুমন্ত ট্যাবে ক্লিক করলে আবার লোড হয়। পিন করা আর শব্দ বাজানো ট্যাব কখনো ঘুমায় না।",
    "Sleep after": "কতক্ষণ পরে ঘুমাবে",
    "5 minutes": "৫ মিনিট",
    "15 minutes": "১৫ মিনিট",
    "30 minutes": "৩০ মিনিট",
    "1 hour": "১ ঘণ্টা",
    "2 hours": "২ ঘণ্টা",
    "RAM Guard": "RAM গার্ড",
    "Keep Comix under a memory limit": "Comix-কে একটা মেমরি সীমার মধ্যে রাখুন",
    "When Comix uses more than the limit, the tabs you haven't used for the longest go to sleep until it is back under.": "Comix সীমার বেশি মেমরি নিলে, সবচেয়ে বেশি সময় ধরে না-ছোঁয়া ট্যাবগুলো ঘুমিয়ে যায়, যতক্ষণ না আবার সীমার নিচে আসে।",
    "Memory limit": "মেমরির সীমা",
    "Data Saver": "ডেটা সেভার",
    "Save mobile data": "মোবাইল ডেটা বাঁচান",
    "Videos don't play by themselves, GIFs play once, and Comix stops loading pages and links in advance. Good for mobile data and hotspots.": "ভিডিও নিজে নিজে চলে না, GIF একবার চলে, আর Comix আগেভাগে পেজ ও লিংক লোড করে না। মোবাইল ডেটা আর হটস্পটের জন্য ভালো।",
    "Look & layout": "লুক ও লেআউট",
    "Compact mode": "কমপ্যাক্ট মোড",
    "Smaller toolbars and tabs, more room for pages.": "ছোট টুলবার আর ট্যাব, পেজের জন্য বেশি জায়গা।",
    "Comix New Tab": "Comix নতুন ট্যাব",
    "Clock, search, your shortcuts and Comix stats on every new tab. Takes effect in new windows.": "প্রতিটা নতুন ট্যাবে ঘড়ি, সার্চ, আপনার শর্টকাট আর Comix-এর হিসাব। নতুন উইন্ডোতে কাজ করবে।",
    "Comix themes": "Comix থিম",
    "Vertical tabs": "খাড়া ট্যাব",
    "Show tabs in a sidebar on the left.": "বাঁদিকের সাইডবারে ট্যাব দেখান।",
    "Show a dot on sleeping tabs": "ঘুমন্ত ট্যাবে একটা চিহ্ন দেখান",
    "Sleeping tabs look slightly faded.": "ঘুমন্ত ট্যাব একটু ঝাপসা দেখায়।",
    "Choose the language for menus and settings.": "মেনু আর সেটিংসের ভাষা বেছে নিন।",
    "Restart Comix now": "এখনই Comix আবার চালু করুন",
    "Privacy": "প্রাইভেসি",
    "Strict tracker blocking": "কড়া ট্র্যাকার ব্লকিং",
    "Blocks trackers, cross-site cookies, cryptominers and fingerprinters. A few sites may need it turned off.": "ট্র্যাকার, ক্রস-সাইট কুকি, ক্রিপ্টোমাইনার আর ফিঙ্গারপ্রিন্টার আটকায়। অল্প কিছু সাইটে এটা বন্ধ করতে হতে পারে।",
    "Tell websites not to sell or share my data": "ওয়েবসাইটকে বলুন আমার ডেটা বিক্রি বা শেয়ার না করতে",
    "Sends the Global Privacy Control signal.": "Global Privacy Control সিগন্যাল পাঠায়।",
    "Privacy Report": "প্রাইভেসি রিপোর্ট",
    "What Comix blocked for you in the last 7 days.": "গত ৭ দিনে Comix আপনার জন্য যা আটকেছে।",
    "Trackers": "ট্র্যাকার",
    "Tracking cookies": "ট্র্যাকিং কুকি",
    "Fingerprinters & miners": "ফিঙ্গারপ্রিন্টার ও মাইনার",
    "Ads (all time)": "অ্যাড (সব মিলিয়ে)",
    "Full protection details": "সুরক্ষার পুরো বিবরণ",
    "Pause distracting sites for a while.": "মনোযোগ নষ্ট করা সাইটগুলো কিছুক্ষণ বন্ধ রাখুন।",
    "Focus 25 min": "২৫ মিনিট ফোকাস",
    "Focus 50 min": "৫০ মিনিট ফোকাস",
    "Choose sites": "সাইট বেছে নিন",
    "Dark pages": "ডার্ক পেজ",
    "Make every website dark": "সব ওয়েবসাইট ডার্ক করুন",
    "Turns light websites dark. Pictures and videos keep their real colours. Sites that are already dark can be skipped below.": "সাদা ওয়েবসাইটকে ডার্ক করে। ছবি আর ভিডিও আসল রঙেই থাকে। যে সাইট আগে থেকেই ডার্ক, সেগুলো নিচে বাদ দিতে পারেন।",
    "Leave these sites as they are": "এই সাইটগুলো যেমন আছে তেমন থাকুক",
    "Separate with commas, for example youtube.com, github.com": "কমা দিয়ে আলাদা করুন, যেমন youtube.com, github.com",
    "For developers": "ডেভেলপারদের জন্য",
    "Browser Toolbox and remote debugging": "Browser Toolbox আর রিমোট ডিবাগিং",
    "Debug Comix itself and connect editors like VS Code. Only turn on if you need it.": "Comix নিজেকেই ডিবাগ করুন আর VS Code-এর মতো এডিটর যুক্ত করুন। দরকার হলেই চালু করবেন।",
    "Disable HTTP cache while DevTools is open": "DevTools খোলা থাকলে HTTP ক্যাশ বন্ধ রাখুন",
    "Always load fresh CSS and JS while you build a site.": "সাইট বানানোর সময় সবসময় নতুন CSS আর JS লোড হবে।",
    "Show DevTools in dark style": "DevTools ডার্ক স্টাইলে দেখান",
    "In any tab press": "যেকোনো ট্যাবে চাপুন",
    "Updates": "আপডেট",
    "Check rotexit.com for new Comix versions": "Comix-এর নতুন ভার্সন আছে কিনা rotexit.com-এ দেখুন",
    "Once a day. Comix asks before downloading anything.": "দিনে একবার। কিছু ডাউনলোড করার আগে Comix জিজ্ঞেস করে নেয়।",
    "Check now": "এখনই দেখুন",
    "About Comix": "Comix সম্পর্কে",
    "Comix version": "Comix ভার্সন",
    "Engine": "ইঞ্জিন",
    "Show welcome screen": "স্বাগতম পেজ দেখান",
    "Checking…": "দেখা হচ্ছে…",
    "You have the latest Comix.": "আপনার কাছে সর্বশেষ Comix আছে।",
    "Couldn't reach rotexit.com right now.": "এই মুহূর্তে rotexit.com-এ পৌঁছানো যাচ্ছে না।",
  };

  const ATTRS = ["placeholder", "aria-label", "title"];
  const tr = s => {
    const k = s.trim();
    return k && Object.hasOwn(T, k) ? s.replace(k, T[k]) : null;
  };
  function walk(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      const v = tr(root.nodeValue);
      if (v !== null) root.nodeValue = v;
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    if (root.localName === "script" || root.localName === "style") return;
    for (const a of ATTRS) {
      if (root.hasAttribute(a)) { const v = tr(root.getAttribute(a)); if (v !== null) root.setAttribute(a, v); }
    }
    for (const c of root.childNodes) walk(c);
  }

  function run() {
    { const t = tr(document.title || ""); if (t !== null) document.title = t; }
    // Welcome heading: "Welcome to Comix" -> "Comix-এ স্বাগতম" (keeps the word animation)
    const words = document.querySelectorAll(".title .word");
    if (words.length === 3) {
      words[0].textContent = "";
      words[1].textContent = "";
      const w = document.createElement("span");
      w.className = "word";
      w.style.animationDelay = "1.15s";
      w.textContent = "স্বাগতম";
      words[2].textContent = "Comix-এ";
      words[2].after(" ", w);
    }
    walk(document.body);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === "characterData") { const v = tr(m.target.nodeValue); if (v !== null && v !== m.target.nodeValue) m.target.nodeValue = v; }
        for (const n of m.addedNodes) walk(n);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run, { once: true });
  else run();
})();
