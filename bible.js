// Bible references: find them in speech ("John chapter 3 verse 16") and show them
// with the book name in each listener's language. Reference only; no Bible text.
//
// Book names exist for: English, Malay, Vietnamese, Mandarin (Simplified), Chinese (Traditional),
// Russian, and (draft, from bible-extra.js) Kazakh, Burmese, Khmer, Lao, Nepali. A language with no
// names falls back to English. All names are first drafts: a church member should check each column
// (see claude/bible-books-review.md in the project docs).
var Bible = (function () {
  const split = (s) => s.split("|");

  // Canonical order, 66 books. Index 0 = Genesis ... 65 = Revelation.
  const NAMES = {
    en: split("Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Songs|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation"),
    ms: split("Kejadian|Keluaran|Imamat|Bilangan|Ulangan|Yosua|Hakim-hakim|Rut|1 Samuel|2 Samuel|1 Raja-raja|2 Raja-raja|1 Tawarikh|2 Tawarikh|Ezra|Nehemia|Ester|Ayub|Mazmur|Amsal|Pengkhotbah|Kidung Agung|Yesaya|Yeremia|Ratapan|Yehezkiel|Daniel|Hosea|Yoel|Amos|Obaja|Yunus|Mikha|Nahum|Habakuk|Zefanya|Hagai|Zakharia|Maleakhi|Matius|Markus|Lukas|Yohanes|Kisah Para Rasul|Roma|1 Korintus|2 Korintus|Galatia|Efesus|Filipi|Kolose|1 Tesalonika|2 Tesalonika|1 Timotius|2 Timotius|Titus|Filemon|Ibrani|Yakobus|1 Petrus|2 Petrus|1 Yohanes|2 Yohanes|3 Yohanes|Yudas|Wahyu"),
    vi: split("Sáng-thế Ký|Xuất Ê-díp-tô Ký|Lê-vi Ký|Dân-số Ký|Phục-truyền Luật-lệ Ký|Giô-suê|Các Quan Xét|Ru-tơ|1 Sa-mu-ên|2 Sa-mu-ên|1 Các Vua|2 Các Vua|1 Sử-ký|2 Sử-ký|Ê-xơ-ra|Nê-hê-mi|Ê-xơ-tê|Gióp|Thi Thiên|Châm Ngôn|Truyền-đạo|Nhã-ca|Ê-sai|Giê-rê-mi|Ca Thương|Ê-xê-chi-ên|Đa-ni-ên|Ô-sê|Giô-ên|A-mốt|Áp-đia|Giô-na|Mi-chê|Na-hum|Ha-ba-cúc|Sô-phô-ni|A-ghê|Xa-cha-ri|Ma-la-chi|Ma-thi-ơ|Mác|Lu-ca|Giăng|Công-vụ các Sứ-đồ|Rô-ma|1 Cô-rinh-tô|2 Cô-rinh-tô|Ga-la-ti|Ê-phê-sô|Phi-líp|Cô-lô-se|1 Tê-sa-lô-ni-ca|2 Tê-sa-lô-ni-ca|1 Ti-mô-thê|2 Ti-mô-thê|Tít|Phi-lê-môn|Hê-bơ-rơ|Gia-cơ|1 Phi-e-rơ|2 Phi-e-rơ|1 Giăng|2 Giăng|3 Giăng|Giu-đe|Khải-huyền"),
    "zh-CN": split("创世记|出埃及记|利未记|民数记|申命记|约书亚记|士师记|路得记|撒母耳记上|撒母耳记下|列王纪上|列王纪下|历代志上|历代志下|以斯拉记|尼希米记|以斯帖记|约伯记|诗篇|箴言|传道书|雅歌|以赛亚书|耶利米书|耶利米哀歌|以西结书|但以理书|何西阿书|约珥书|阿摩司书|俄巴底亚书|约拿书|弥迦书|那鸿书|哈巴谷书|西番雅书|哈该书|撒迦利亚书|玛拉基书|马太福音|马可福音|路加福音|约翰福音|使徒行传|罗马书|哥林多前书|哥林多后书|加拉太书|以弗所书|腓立比书|歌罗西书|帖撒罗尼迦前书|帖撒罗尼迦后书|提摩太前书|提摩太后书|提多书|腓利门书|希伯来书|雅各书|彼得前书|彼得后书|约翰一书|约翰二书|约翰三书|犹大书|启示录"),
    "zh-TW": split("創世記|出埃及記|利未記|民數記|申命記|約書亞記|士師記|路得記|撒母耳記上|撒母耳記下|列王紀上|列王紀下|歷代志上|歷代志下|以斯拉記|尼希米記|以斯帖記|約伯記|詩篇|箴言|傳道書|雅歌|以賽亞書|耶利米書|耶利米哀歌|以西結書|但以理書|何西阿書|約珥書|阿摩司書|俄巴底亞書|約拿書|彌迦書|那鴻書|哈巴谷書|西番雅書|哈該書|撒迦利亞書|瑪拉基書|馬太福音|馬可福音|路加福音|約翰福音|使徒行傳|羅馬書|哥林多前書|哥林多後書|加拉太書|以弗所書|腓立比書|歌羅西書|帖撒羅尼迦前書|帖撒羅尼迦後書|提摩太前書|提摩太後書|提多書|腓利門書|希伯來書|雅各書|彼得前書|彼得後書|約翰一書|約翰二書|約翰三書|猶大書|啟示錄"),
    ru: split("Бытие|Исход|Левит|Числа|Второзаконие|Иисус Навин|Судей|Руфь|1 Царств|2 Царств|3 Царств|4 Царств|1 Паралипоменон|2 Паралипоменон|Ездра|Неемия|Есфирь|Иов|Псалтирь|Притчи|Екклесиаст|Песня Песней|Исаия|Иеремия|Плач Иеремии|Иезекииль|Даниил|Осия|Иоиль|Амос|Авдий|Иона|Михей|Наум|Аввакум|Софония|Аггей|Захария|Малахия|От Матфея|От Марка|От Луки|От Иоанна|Деяния|Римлянам|1 Коринфянам|2 Коринфянам|Галатам|Ефесянам|Филиппийцам|Колоссянам|1 Фессалоникийцам|2 Фессалоникийцам|1 Тимофею|2 Тимофею|Титу|Филимону|Евреям|Иакова|1 Петра|2 Петра|1 Иоанна|2 Иоанна|3 Иоанна|Иуды|Откровение"),
  };
  // Note: in the Russian Bible, 1-2 Samuel are called 1-2 Царств and 1-2 Kings are 3-4 Царств.

  // Draft names for more languages, loaded from bible-extra.js when present.
  let EXTRA = null;
  try { EXTRA = typeof BIBLE_EXTRA !== "undefined" ? BIBLE_EXTRA : (typeof require !== "undefined" ? require("./bible-extra.js") : null); } catch (e) { /* optional */ }
  if (EXTRA) Object.keys(EXTRA.names).forEach((k) => { NAMES[k] = EXTRA.names[k]; });

  // Other names a speaker might say, as extra spellings. [book index, alias]
  const ALIASES = {
    en: [[18, "psalm"], [21, "song of solomon"], [21, "songs of solomon"], [21, "song of songs"], [65, "revelations"], [65, "the revelation"], [43, "acts of the apostles"]],
    ms: [[43, "Kisah Rasul"], [43, "Kisah Rasul-rasul"], [18, "Mazmur"], [20, "Pengkhotbah"], [64, "Yudas"], [65, "Wahyu"], [44, "Roma"], [8, "1 Samuel"], [10, "1 Raja"], [11, "2 Raja"]],
    "zh-CN": [[18, "诗"], [18, "诗篇"], [65, "启示录"], [42, "约翰福音"], [21, "雅歌"]],
    "zh-TW": [[18, "詩"], [65, "啟示錄"], [42, "約翰福音"]],
    ru: [[18, "Псалом"], [18, "Псалмы"], [18, "Псалтырь"], [39, "Матфея"], [40, "Марка"], [41, "Луки"], [42, "Иоанна"], [64, "Иуды"], [0, "Бытие"]],
    vi: [[18, "Thi-thiên"], [42, "Giăng"], [65, "Khải huyền"], [43, "Công vụ"]],
  };

  if (EXTRA) Object.keys(EXTRA.aliases).forEach((k) => { ALIASES[k] = (ALIASES[k] || []).concat(EXTRA.aliases[k]); });

  // Number of chapters in each book, for rejecting mishearings such as "Job 300".
  const CHAPTERS = [50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22];
  const SINGLE = new Set([30, 56, 62, 63, 64]); // Obadiah, Philemon, 2 John, 3 John, Jude: one chapter

  // ---- numbers: digits, English words, Chinese numerals ----
  const EN_UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
  const EN_TEENS = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const U = Object.keys(EN_UNITS).join("|");
  const T = Object.keys(EN_TEENS).join("|");
  const D = Object.keys(EN_TENS).join("|");
  const ENW = "(?:(?:" + U + ")\\s+hundred(?:\\s+and)?\\s+)?(?:(?:" + D + ")(?:[ -](?:" + U + "))?|" + T + "|" + U + ")";
  const ZH = "[零〇一二两兩三四五六七八九十百]+";
  const NUM = "(\\d{1,3}|" + ENW + "|" + ZH + ")";
  const ZHD = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

  function parseNum(s) {
    s = String(s).trim().toLowerCase();
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    if (new RegExp("^" + ZH + "$").test(s)) {
      let total = 0, cur = 0;
      for (const ch of s) {
        if (ch === "百") { total += (cur || 1) * 100; cur = 0; }
        else if (ch === "十") { total += (cur || 1) * 10; cur = 0; }
        else cur = ZHD[ch];
      }
      return total + cur;
    }
    let total = 0;
    s.split(/[\s-]+/).forEach((w) => {
      if (w === "and") return;
      if (w === "hundred") total = (total || 1) * 100;
      else if (w in EN_UNITS) total += EN_UNITS[w];
      else if (w in EN_TEENS) total += EN_TEENS[w];
      else if (w in EN_TENS) total += EN_TENS[w];
    });
    return total;
  }

  // ---- matching ----
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hasCJK = (s) => /[\u3400-\u9fff]/.test(s);
  const norm = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const cache = {};

  function setFor(code) {
    if (cache[code]) return cache[code];
    const map = new Map();
    // A name that ends in a number (Kazakh "Жохан 1" for 1 John) would swallow the chapter number of the
    // plain book name, so such names are only used for display, not for finding references.
    const add = (name, idx) => { const k = norm(name); if (k && !/\d$/.test(k) && !map.has(k)) map.set(k, idx); };
    ["en", code].forEach((c) => {
      (NAMES[c] || []).forEach((n, i) => add(n, i));
      (ALIASES[c] || []).forEach(([i, n]) => add(n, i));
    });
    const names = [...map.keys()].sort((a, b) => b.length - a.length);
    const parts = names.map((n) => {
      const body = esc(n).replace(/ /g, "\\s*");
      return hasCJK(n) ? body : "(?<![\\p{L}\\p{N}])" + body + "(?![\\p{L}])";
    });
    cache[code] = { map, re: new RegExp("(" + parts.join("|") + ")", "giu") };
    return cache[code];
  }

  const TAIL = new RegExp(
    "^[\\s,]*(?:chapters?|bab|chương|глава)?\\s*" + NUM + "\\s*[章篇]?" +
    "(?:\\s*(?:[:：.,]|verses?|ayat|câu|стих|v\\b|節|节)?\\s*" + NUM + "\\s*[節节]?" +
    "(?:\\s*(?:-|–|—|to|through|hingga|sampai|đến|至|到)\\s*" + NUM + ")?)?", "iu");

  // Spoken ordinals ("first John") become digits.
  function prep(text) {
    return String(text).replace(/\b(first|1st)\s+(?=\p{L})/giu, "1 ").replace(/\b(second|2nd)\s+(?=\p{L})/giu, "2 ").replace(/\b(third|3rd)\s+(?=\p{L})/giu, "3 ");
  }

  // Returns [{ b: bookIndex, c, v, v2 }] in the order found. v and v2 may be 0 (not given).
  function findRefs(text, code) {
    const out = [];
    if (!text) return out;
    const t = prep(text);
    const { map, re } = setFor(code || "en");
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(t))) {
      const b = map.get(norm(m[1]));
      if (b === undefined) continue;
      const tail = TAIL.exec(t.slice(re.lastIndex, re.lastIndex + 80));
      if (!tail) continue;
      let c = parseNum(tail[1]), v = tail[2] ? parseNum(tail[2]) : 0, v2 = tail[3] ? parseNum(tail[3]) : 0;
      if (SINGLE.has(b) && !v) { v = c; c = 1; }
      if (!c || c > CHAPTERS[b]) continue;
      if (v2 && v2 <= v) v2 = 0;
      if (!out.some((r) => r.b === b && r.c === c && r.v === v && r.v2 === v2)) out.push({ b, c, v, v2 });
      re.lastIndex += tail[0].length;
    }
    return out;
  }

  function bookName(b, code) {
    return ((NAMES[code] || [])[b]) || NAMES.en[b];
  }
  function formatRef(r, code) {
    if (!r || typeof r.b !== "number" || !NAMES.en[r.b]) return "";
    const rng = r.v ? r.v + (r.v2 ? "\u2013" + r.v2 : "") : "";
    if (SINGLE.has(r.b) && r.c === 1 && r.v) return bookName(r.b, code) + " " + rng; // "Jude 3"
    return bookName(r.b, code) + " " + r.c + (rng ? ":" + rng : "");
  }
  // Check what came over the wire before showing it.
  function clean(p) {
    if (!p) return null;
    const b = p.b | 0, c = p.c | 0, v = p.v | 0, v2 = p.v2 | 0;
    if (b < 0 || b > 65 || c < 1 || c > CHAPTERS[b] || v < 0 || v > 200 || v2 < 0 || v2 > 200) return null;
    return { b, c, v, v2 };
  }

  return { findRefs, formatRef, bookName, clean, NAMES, CHAPTERS, languages: Object.keys(NAMES) };
})();
if (typeof module !== "undefined") module.exports = Bible;
