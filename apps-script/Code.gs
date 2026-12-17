// Free translation endpoint using Google Apps Script.
// Setup: script.google.com > New project > paste this file > Deploy > New deployment
// > type "Web app" > Execute as "Me" > Who has access "Anyone" > Deploy.
// Copy the Web app URL into config.js as translateUrl.
// After changing this file: Deploy > Manage deployments > pencil icon > Version: New version > Deploy.
//
// KEY: a long random text that only your admin pages know. Make one on the site's setpin.html page.
// Requests without the right key are refused, so someone who finds the URL cannot use up your quota.
// Leave it "" and anyone with the URL can use the service.
var KEY = "79474a42d47f8cc19927f4cc41678af9dcc069f9";

// Most translation calls allowed per day (UTC). A guess to stay under Google's free quota; verify the
// current quota in Google's documentation. Set 0 for no cap. The count is approximate.
var DAILY_CAP = 4000;

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function underCap() {
  if (!DAILY_CAP) return true;
  var props = PropertiesService.getScriptProperties();
  var today = Utilities.formatDate(new Date(), "UTC", "yyyy-MM-dd");
  var parts = (props.getProperty("count") || "").split(":");
  var n = parts[0] === today ? Number(parts[1]) || 0 : 0;
  if (n >= DAILY_CAP) return false;
  props.setProperty("count", today + ":" + (n + 1));
  return true;
}

function doGet(e) {
  var p = e.parameter || {};
  if (KEY && p.key !== KEY) return reply({ error: "unauthorized" });
  var text = (p.text || "").slice(0, 1000);
  var source = p.source || "en";
  var target = p.target || "en";
  var translation = "";
  try {
    if (text && source !== target) {
      if (!underCap()) return reply({ error: "limit" });
      translation = LanguageApp.translate(text, source, target);
    }
  } catch (err) {
    translation = "";
  }
  return reply({ translation: translation });
}
