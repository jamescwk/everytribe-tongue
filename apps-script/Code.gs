// Free translation endpoint using Google Apps Script.
// Setup: script.google.com > New project > paste this file > Deploy > New deployment
// > type "Web app" > Execute as "Me" > Who has access "Anyone" > Deploy.
// Copy the Web app URL into config.js as translateUrl.
// Free quota applies (roughly 5,000 translation calls per day on a free Google account, per other projects' notes; verify).

function doGet(e) {
  var text = ((e.parameter && e.parameter.text) || "").slice(0, 1000);
  var source = (e.parameter && e.parameter.source) || "en";
  var target = (e.parameter && e.parameter.target) || "en";
  var translation = "";
  try {
    if (text && source !== target) {
      translation = LanguageApp.translate(text, source, target);
    }
  } catch (err) {
    translation = "";
  }
  return ContentService.createTextOutput(JSON.stringify({ translation: translation }))
    .setMimeType(ContentService.MimeType.JSON);
}
