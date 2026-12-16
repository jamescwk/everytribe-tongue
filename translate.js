// On-device translation (Chrome built-in Translator API).
//
// Phones translate the speaker's words themselves, using a small language model
// that lives in the browser. No server call, no daily quota, and it keeps working
// with no internet once the language pack is downloaded.
//
// Not every browser has it (Chrome on desktop 138+, Chrome on Android 161+), and
// not every language is supported. The table below lists the languages Chrome's
// built-in translator can produce, keyed by the app's language code. Anything not
// listed here stays on the server path (Apps Script).
const ON_DEVICE_CODES = {
  en: "en",
  "zh-CN": "zh",
  "zh-TW": "zh-Hant",
  vi: "vi",
  ru: "ru",
  th: "th",
  ja: "ja",
  ko: "ko",
  id: "id",
  hi: "hi",
  ta: "ta",
  te: "te",
  bn: "bn",
  ar: "ar",
  es: "es",
  fr: "fr",
  de: "de",
  pt: "pt"
  // ms (Malay), kk, my, km, lo, ne are NOT in Chrome's built-in list — they use the server.
};

// The Chrome code for one of the app's language codes, or "" if Chrome can't do it.
function onDeviceCode(appCode) {
  return ON_DEVICE_CODES[appCode] || "";
}

// True when this browser has the built-in Translator API at all.
function hasOnDeviceTranslator() {
  return typeof self !== "undefined" && "Translator" in self;
}

// availability: "available" | "downloadable" | "downloading" | "unavailable"
// ("" when the API or the language pair is not usable here).
async function onDeviceAvailability(appCode) {
  if (!hasOnDeviceTranslator() || !ON_DEVICE_CODES[appCode]) return "";
  try {
    const r = await Translator.availability({
      sourceLanguage: "en",
      targetLanguage: ON_DEVICE_CODES[appCode]
    });
    return r || "";
  } catch (e) {
    return "";
  }
}

// One on-device translator per target language, created once and reused.
// create() can trigger a language-pack download and needs a tap (user activation).
const _onDeviceTranslators = {};
async function onDeviceTranslator(appCode, onProgress) {
  const target = ON_DEVICE_CODES[appCode];
  if (!target || !hasOnDeviceTranslator()) return null;
  if (_onDeviceTranslators[appCode]) return _onDeviceTranslators[appCode];
  const options = { sourceLanguage: "en", targetLanguage: target };
  if (onProgress) {
    options.monitor = (m) => {
      m.addEventListener("downloadprogress", (e) => {
        try { onProgress(Math.max(0, Math.min(1, e.loaded || 0))); } catch (err) { /* ignore */ }
      });
    };
  }
  const t = await Translator.create(options);
  _onDeviceTranslators[appCode] = t;
  return t;
}

// Translates one line on this device. Returns "" when it cannot (caller falls back
// to the server translation that arrives with the caption).
async function translateOnDevice(text, appCode) {
  if (!text || !ON_DEVICE_CODES[appCode]) return "";
  try {
    const t = await onDeviceTranslator(appCode);
    if (!t) return "";
    return await t.translate(text);
  } catch (e) {
    return "";
  }
}
