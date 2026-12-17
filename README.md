# Kinspeak

Simple live captions and translation for church sessions.

- **Admin page** (`admin.html`): runs on a laptop with a microphone. Press Start. Share the link or QR code.
- **Participant page** (`join.html?s=CODE`): opens in any phone browser. Choose a language and read the captions.

No accounts, no app install for participants.

## Quick test (one computer, no setup)

1. Open `admin.html` in Google Chrome. Allow the microphone.
2. Press Start and speak. The text appears on the admin page.
3. Open the share link in a second tab in the same browser to see captions there.

**The admin page works in Google Chrome on a laptop, desktop or Android phone** (speech recognition isn't supported in Firefox, and is unconfirmed on iPhone). On a phone, keep the page on screen and the phone unlocked while speaking: Android pauses speech recognition when the screen locks or another app is in front, and the microphone level bar is off while speaking. It also needs an internet connection. Participants can use any browser. Chinese and Vietnamese are translated by the server, so they work everywhere; other on-device languages need Chrome. Pages must be opened from a secure address (https) or `localhost`.

## Going live for participants (developer setup, one time)

1. **Realtime:** create a free project at supabase.com. In Project Settings > API, copy the URL and the `anon` key into `config.js` as `supabaseUrl` and `supabaseAnonKey`.
2. **Translation (optional):** deploy `apps-script/Code.gs` as a web app (steps are in the file) and paste its URL into `translateUrl`. Leave it empty to show captions only.
3. **Hosting:** put the folder on a static host with https, such as GitHub Pages or Netlify. Open the admin page from that address.
4. **Rehearse:** run a full session with a phone on mobile data and one on Wi-Fi.

## Weak or intermittent internet (built in)

- **Admin:** captions are saved on the laptop and sent when the connection returns. The link stays the same after a reload or crash (for 6 hours). Plain-language status says what is wrong. The microphone has a level bar and a test button. The laptop screen is kept awake while speaking. The transcript can be downloaded.
- **Participants:** phones keep the captions they have read, ask the admin for any lines they missed when they reconnect, and show whether the speaker is live. Pages are saved on the phone, so they still open on a weak connection.
- **Translation:** each line is retried (newest first) until it arrives. Until then participants see the original text, marked as such.
- **Not covered:** speech recognition still needs internet (Chrome sends audio to Google). A fully offline mode would need a local speech engine and server, and is a separate project.

## Message volume and problem reports

- The free live link has a per-second message limit (Supabase free: 100 per second, unverified how it counts). The admin page sends one caption per sentence plus one combined translation update, spaces messages at least `sendSpacingMs` apart, and sends a heartbeat every `heartbeatSeconds`. Tune these in `config.js`.
- **Report a problem** (admin page) copies a short report (browser, connection, microphone, translation status, recent events; no captions) and opens WhatsApp. Set `supportWhatsApp` in `config.js` to your number, digits only with country code.
- The admin page shows a reminder to plug in and test the microphone until sound has been heard.
- **Translation panel (admin page):** choose which languages the server translates for this session, or choose all or clear all. Set a call limit for the session (0 = no limit). The panel shows the calls per sentence and calls used so far. Phones are sent the chosen list and offer only those languages, plus any they can translate on their own. `config.js` holds the defaults (`translateNow` and `maxTranslationCalls`).

## Admin PIN

The admin page asks for a PIN once per computer and then remembers it. The PIN is stored in `config.js` only as a fingerprint (`adminPinHash`). To change it, open `setpin.html` on the site, type the new PIN, and paste the line it shows into `config.js`. Changing it signs everyone out. Set `adminPinHash: ""` to turn the PIN off.

This is a lock on the door, not a vault: the site is static, so someone with technical skill can bypass the page. It stops casual visitors and accidental use. It does not make session codes secret.

## Fake-caption protection

- **Signed captions.** Each session makes a signing key on the admin laptop. Every caption is signed, and the participant link carries only the public half (after the `#` sign, so it is never sent to a server). Phones ignore any caption that is not signed by the admin, so someone who only has the link cannot post fake captions. Old links without the `#k=` part still work but are not protected.
- **Session codes are 10 characters** (they were 6).
- **Weak spots.** If an app strips the `#...` part of a shared link, that phone falls back to unprotected mode. Anyone can still flood the channel with junk (phones ignore it, but it uses their battery). This needs a secure (https) page.

## Translation key and daily cap

The Apps Script refuses requests without a key, and stops after `DAILY_CAP` calls a day (default 4000, a guess to verify).

1. Open `setpin.html` on the site and press **Make a key**.
2. Paste the `var KEY = "...";` line into the Apps Script (replacing `var KEY = "";`), then Deploy > Manage deployments > pencil > New version > Deploy. Use the same deployment so the URL stays the same.
3. Send the setup link to the admin. He opens it once in Chrome on the device he will use as admin (laptop or Android phone). The key is saved there and removed from the address bar. Do the same on any computer you run `langtest.html` from.

The key is not in this repository. It is visible to anyone using a computer that has it, so treat the setup link as private. If it leaks, make a new key and repeat the steps.

## Language test page

Open `langtest.html` on the deployed site. It sends one English sample through the live translation service for every language, translates it back to English, can test Chrome speech recognition per language, and lets a native reader mark each language "Looks right" or "Needs fixing". Run it before switching a language on in `translateNow`.

## Files

- `index.html`: landing page
- `admin.html`: admin page (speech, status, invite, transcript)
- `join.html`: participant page (language, captions, text size, light/dark)
- `app.css`: all styles
- `common.js`: live channel with reconnect, translation with retry
- `config.js`: all settings (edit this file only)
- `sw.js`: saves pages on each device for weak connections
- `vendor/qrcode.js`: QR code library (MIT), so the QR works without internet
- `apps-script/Code.gs`: optional free translation endpoint

## Status

Prototype. Tested in headless Chrome with a simulated microphone, speech, and translation service (outage, recovery, late join, reload). Not yet tested on real phones, a real Supabase link, or real venues. Verify language codes and translation quality for each language before use.
