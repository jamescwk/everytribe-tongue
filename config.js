// Settings for the whole app. Edit this file only.
// Leave the Supabase and translate fields empty to test on one computer
// (admin and join pages open in the same browser).
window.CONFIG = {
  // Free Supabase project: Project Settings > API
  supabaseUrl: "",
  supabaseAnonKey: "",

  // Apps Script web app URL (see apps-script/Code.gs). Empty = captions only, no translation.
  translateUrl: "",

  // Languages participants can read. "code" is the translation target; "speech" is the
  // speaker-side recognition code used when that language is spoken.
  // "phase" is the planned rollout (from the team's plan): Jan, Feb, Jul, or "core" = available from the start.
  // Codes are unverified against the translation service. Check each one before the venue goes live.
  languages: [
    { code: "en",    label: "English",              speech: "en-US", phase: "core" },
    { code: "ms",    label: "Bahasa Melayu",        speech: "ms-MY", phase: "core" },
    { code: "zh-CN", label: "中文 (普通话 Mandarin)", speech: "zh-CN", phase: "core" },
    { code: "zh-TW", label: "中文 (粵語 Cantonese, 繁體)", speech: "zh-HK", phase: "core" },
    { code: "kk",    label: "Қазақша (Kazakh)",     speech: "kk-KZ", phase: "core" },
    { code: "my",    label: "မြန်မာ (Burmese)",       speech: "my-MM", phase: "core" },
    { code: "km",    label: "ខ្មែរ (Khmer)",         speech: "km-KH", phase: "core" },
    { code: "lo",    label: "ລາວ (Lao)",            speech: "lo-LA", phase: "Jan" },
    { code: "ne",    label: "नेपाली (Nepali)",      speech: "ne-NP", phase: "Feb" },
    { code: "ru",    label: "Русский (Russian)",    speech: "ru-RU", phase: "Jul" }
  ]
};
