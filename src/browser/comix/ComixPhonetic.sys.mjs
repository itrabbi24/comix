/* Comix Bangla phonetic typing (roadmap 71). Developed by Rotexit (rotexit.com)
 * Avro-style English-letters-to-Bangla rules, written for Comix: "ami tomake bhalobashi"
 * becomes "আমি তোমাকে ভালোবাসি". A word is converted when you type a space, Enter or
 * punctuation after it. Capital letters matter only where they change the sound
 * (T D N S R O I U Y and the pairs Th Dh Rh Ng NG OI OU Sh). */

// Independent vowel, vowel sign (kar)
const VOWELS = {
  o: ["অ", ""], a: ["আ", "া"], aa: ["আ", "া"], i: ["ই", "ি"], I: ["ঈ", "ী"], ee: ["ঈ", "ী"], ii: ["ঈ", "ী"], u: ["উ", "ু"], oo: ["উ", "ু"],
  U: ["ঊ", "ূ"], e: ["এ", "ে"], OI: ["ঐ", "ৈ"], O: ["ও", "ো"], OU: ["ঔ", "ৌ"],
  rri: ["ঋ", "ৃ"],
};

const CONS = {
  k: "ক", kh: "খ", g: "গ", gh: "ঘ", Ng: "ঙ", c: "চ", ch: "ছ", j: "জ", jh: "ঝ", NG: "ঞ",
  T: "ট", Th: "ঠ", D: "ড", Dh: "ঢ", N: "ণ", t: "ত", th: "থ", d: "দ", dh: "ধ", n: "ন",
  p: "প", ph: "ফ", f: "ফ", b: "ব", bh: "ভ", v: "ভ", m: "ম", z: "য", r: "র", l: "ল",
  sh: "শ", S: "ষ", Sh: "ষ", s: "স", h: "হ", R: "ড়", Rh: "ঢ়", Y: "য়", x: "ক্স", q: "ক",
  "t``": "ৎ",
  // common joined letters (juktakkhor)
  kk: "ক্ক", kT: "ক্ট", kt: "ক্ত", kSh: "ক্ষ", kkh: "ক্ষ", khm: "ক্ষ্ম", ks: "ক্স", gn: "গ্ন", gdh: "গ্ধ", gm: "গ্ম",
  Ngk: "ঙ্ক", Ngg: "ঙ্গ", cc: "চ্চ", cch: "চ্ছ", jj: "জ্জ", jNG: "জ্ঞ", gg: "জ্ঞ", NGc: "ঞ্চ", NGj: "ঞ্জ",
  TT: "ট্ট", DD: "ড্ড", NT: "ণ্ট", ND: "ণ্ড", NN: "ণ্ণ", tt: "ত্ত", tth: "ত্থ", tm: "ত্ম", tn: "ত্ন",
  dd: "দ্দ", ddh: "দ্ধ", dbh: "দ্ভ", dm: "দ্ম", nt: "ন্ত", nth: "ন্থ", nd: "ন্দ", ndh: "ন্ধ", nn: "ন্ন", nm: "ন্ম",
  pt: "প্ত", pp: "প্প", bd: "ব্দ", bb: "ব্ব", bj: "ব্জ", mp: "ম্প", mb: "ম্ব", mm: "ম্ম", mbh: "ম্ভ",
  ll: "ল্ল", lp: "ল্প", lk: "ল্ক", shc: "শ্চ", ST: "ষ্ট", STh: "ষ্ঠ", Sp: "ষ্প", Sk: "ষ্ক", SN: "ষ্ণ",
  sk: "স্ক", st: "স্ত", sth: "স্থ", sp: "স্প", sm: "স্ম", sn: "স্ন", hm: "হ্ম", hn: "হ্ন",
};

const OTHER = { ng: "ং", ":": "ঃ", "^": "ঁ", rr: "র্", "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
  "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯" };

// r / y / w right after a consonant become the joined forms (র-ফলা, য-ফলা, ব-ফলা)
const PHOLA = { r: "্র", y: "্য", w: "্ব" };
const R_PHOLA_AFTER = new Set(["k", "kh", "g", "gh", "t", "th", "d", "dh", "p", "ph", "f", "b", "bh", "v", "sh", "s", "S", "T", "D"]);

// Letters whose capital form means something; every other capital is read as lowercase.
const KEEP_CASE = /[TDNSROIUY]/;

const PATTERNS = [...new Set([...Object.keys(VOWELS), ...Object.keys(CONS), ...Object.keys(OTHER), ...Object.keys(PHOLA), "w", "y"])]
  .sort((a, b) => b.length - a.length);

function normalise(word) {
  // ড় never starts a word, so a capital R at the start (a name, a sentence) is র
  if (/^R(?!h)/.test(word)) word = "r" + word.slice(1);
  let out = "";
  for (let i = 0; i < word.length; i++) {
    const ch = word[i], two = word.slice(i, i + 2);
    if (["Th", "Dh", "Rh", "Ng", "NG", "OI", "OU", "Sh", "ST", "SN"].includes(two)) { out += two; i++; continue; }
    out += KEEP_CASE.test(ch) ? ch : ch.toLowerCase();
  }
  return out;
}

// Everyday words whose usual English spelling the rules can't guess (lowercase keys).
const WORDS = {
  tomake: "তোমাকে", tomar: "তোমার", tomra: "তোমরা", tomader: "তোমাদের", toma: "তোমা", amra: "আমরা", amader: "আমাদের",
  bhalobashi: "ভালোবাসি", valobashi: "ভালোবাসি", bhalobasha: "ভালোবাসা", valobasa: "ভালোবাসা", bhalobasa: "ভালোবাসা",
  valo: "ভালো", bhalo: "ভালো", kharap: "খারাপ", shundor: "সুন্দর", sundor: "সুন্দর", dhonnobad: "ধন্যবাদ", dhonyobad: "ধন্যবাদ",
  bristi: "বৃষ্টি", brishti: "বৃষ্টি", shikkha: "শিক্ষা", porikkha: "পরীক্ষা", school: "স্কুল", college: "কলেজ",
  raat: "রাত", rat: "রাত", din: "দিন", ashol: "আসল", jabe: "যাবে", jabo: "যাবো", jai: "যাই", jao: "যাও", jodi: "যদি",
  jonno: "জন্য", jonyo: "জন্য", kono: "কোনো", keno: "কেন", kemne: "কেমনে", kothay: "কোথায়", kotha: "কথা", kobe: "কবে",
  bangladesh: "বাংলাদেশ", bangladeshi: "বাংলাদেশি", shubho: "শুভ", priyo: "প্রিয়", dukkho: "দুঃখ", sukh: "সুখ",
  shob: "সব", sob: "সব", shobai: "সবাই", sobai: "সবাই", ekhane: "এখানে", okhane: "ওখানে", shekhane: "সেখানে",
  holo: "হলো", hoyeche: "হয়েছে", hoyse: "হইছে", korbo: "করবো", korte: "করতে", korechi: "করেছি", korlam: "করলাম",
  ache: "আছে", achi: "আছি", achen: "আছেন", nai: "নাই", nei: "নেই", na: "না", ha: "হ্যাঁ", hae: "হ্যাঁ", hya: "হ্যাঁ",
  ki: "কি", ke: "কে", ar: "আর", o: "ও", ei: "এই", oi: "ওই", se: "সে", she: "সে", tini: "তিনি", ora: "ওরা",
  manush: "মানুষ", desh: "দেশ", bhai: "ভাই", vai: "ভাই", apu: "আপু", ma: "মা", baba: "বাবা", bondhu: "বন্ধু",
  kaj: "কাজ", somoy: "সময়", shomoy: "সময়", taka: "টাকা", khabar: "খাবার", pani: "পানি", jol: "জল", ghum: "ঘুম",
  assalamualaikum: "আসসালামু আলাইকুম", salam: "সালাম", inshallah: "ইনশাআল্লাহ", alhamdulillah: "আলহামদুলিল্লাহ",
  computer: "কম্পিউটার", internet: "ইন্টারনেট", mobile: "মোবাইল", phone: "ফোন", facebook: "ফেসবুক", comix: "Comix",
};

export function toBangla(word) {
  const known = WORDS[word.toLowerCase()];
  if (known && word === word.toLowerCase()) return known;
  const w = normalise(word);
  let out = "", i = 0, prevCons = null; // prevCons: key of the consonant just written (no vowel after it yet)
  while (i < w.length) {
    const pat = PATTERNS.find(p => w.startsWith(p, i));
    if (!pat) { out += w[i++]; prevCons = null; continue; }
    i += pat.length;
    const atEnd = i >= w.length;
    if (VOWELS[pat]) {
      const [indep, kar] = VOWELS[pat];
      if (prevCons) out += pat === "o" ? (atEnd && out.length > 1 ? "ো" : "") : kar;
      else out += indep;
      prevCons = null;
    } else if (prevCons && (pat === "y" || pat === "w" || (pat === "r" && R_PHOLA_AFTER.has(prevCons)))) {
      out += PHOLA[pat];          // the consonant cluster stays open for a vowel sign
    } else if (CONS[pat]) {
      out += CONS[pat];
      prevCons = pat;
    } else if (pat === "y") {    // y at the start or after a vowel = য়
      out += "য়";
      prevCons = "Y";
    } else if (pat === "w") {    // w alone = ও
      out += "ও";
      prevCons = null;
    } else {
      out += OTHER[pat];
      prevCons = pat === "rr" ? "r" : null;
    }
  }
  return out;
}

// Converts the Latin parts of a run of text; keeps anything that is not a-z.
export function convertText(text) {
  return text.replace(/[A-Za-z][A-Za-z`^:]*|[0-9]+/g, m => toBangla(m));
}
