// Settings for the whole app. Edit this file only.
// Leave the Supabase and translate fields empty to test on one computer
// (admin and join pages open in the same browser).
window.CONFIG = {
  // Free Supabase project: Project Settings > API
  supabaseUrl: "https://momkkxqxpezjvacqheyf.supabase.co",
  supabaseAnonKey: "sb_publishable_-2pSVqUOr3bSti_COCSU-w_9E-WwDxS",

  // Apps Script web app URL (see apps-script/Code.gs). Empty = captions only, no translation.
  translateUrl: "https://script.google.com/macros/s/AKfycbwKohvzzDdnJWrnyt4opWXDo1nSSiT8t04e040NUZasU--uqODEy4eDq2TUTYGDfBQ/exec",

  // Limits while the free translation quota is being tested.
  // Only these languages are translated on the server, and only these appear in the
  // participant's language list (plus the on-device languages below).
  // (Captions always show in the speaker's own language.)
  // Languages in the on-device table (translate.js: zh-CN, zh-TW, vi, ru, th, ja, ko, ...)
  // are translated on the phone itself and do NOT use the server quota.
  translateNow: ["en", "ms", "zh-CN", "vi"],
  // Stop translating after this many calls in one session (each sentence uses one call per language).
  maxTranslationCalls: 2000,

  // Message pacing for the free live link (Supabase free plan: 100 messages per second, unverified how counted).
  // Minimum gap between messages the admin sends, in milliseconds.
  sendSpacingMs: 300,
  // How often the admin page tells phones "the speaker is here", in seconds.
  heartbeatSeconds: 15,
  retentionDays: 7, // sessions stored in a browser are deleted this many days after they began (0 = keep)

  // Admin PIN, stored as a fingerprint (hash), not the PIN itself. Empty means no PIN is asked.
  // To change it: open setpin.html on the site, type the new PIN, and paste the line it shows here.
  adminPinHash: "",

  // WhatsApp number that "Report a problem" sends to, digits only with country code (for example 60123456789).
  // Leave empty and the admin chooses a contact in WhatsApp.
  supportWhatsApp: "60166263909",

  // Languages participants can read. "code" is the translation target; "speech" is the
  // speaker-side recognition code used when that language is spoken.
  // Codes are unverified against the translation service. Check each one before the venue goes live.
  languages: [
    { code: "en",    label: "English",              speech: "en-US" },
    { code: "ms",    label: "Bahasa Melayu",        speech: "ms-MY" },
    { code: "vi",    label: "Tiếng Việt (Vietnamese)", speech: "vi-VN" },
    { code: "zh-CN", label: "中文 (普通话 Mandarin)", speech: "zh-CN" },
    { code: "zh-TW", label: "中文 (粵語 Cantonese, 繁體)", speech: "zh-HK" },
    { code: "kk",    label: "Қазақша (Kazakh)",     speech: "kk-KZ" },
    { code: "my",    label: "မြန်မာ (Burmese)",       speech: "my-MM" },
    { code: "km",    label: "ខ្មែរ (Khmer)",         speech: "km-KH" },
    { code: "lo",    label: "ລາວ (Lao)",            speech: "lo-LA" },
    { code: "ne",    label: "नेपाली (Nepali)",      speech: "ne-NP" },
    { code: "ru",    label: "Русский (Russian)",    speech: "ru-RU" }
  ]
};
