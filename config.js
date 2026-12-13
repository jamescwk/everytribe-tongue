// Settings for the whole app. Edit this file only.
// Leave the Supabase and translate fields empty to test on one computer
// (admin and join pages open in the same browser).
window.CONFIG = {
  // Free Supabase project: Project Settings > API
  supabaseUrl: "",
  supabaseAnonKey: "",

  // Apps Script web app URL (see apps-script/Code.gs). Empty = captions only, no translation.
  translateUrl: "",

  // Languages participants can choose. Codes must match what the translate step accepts.
  targetLanguages: [
    { code: "en", label: "English" },
    { code: "vi", label: "Tiếng Việt" },
    { code: "zh-CN", label: "中文" },
    { code: "ms", label: "Bahasa Melayu" }
  ],

  // Languages the speaker can choose (speech recognition codes).
  speakerLanguages: [
    { code: "en-US", label: "English" },
    { code: "ms-MY", label: "Bahasa Melayu" },
    { code: "zh-CN", label: "中文" },
    { code: "vi-VN", label: "Tiếng Việt" }
  ]
};
