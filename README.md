# everytribe-tongue

Simple live captions and translation for church sessions.

- **Admin page** (`admin.html`): runs on a laptop with a microphone. Press Start. Share the link or QR code.
- **Participant page** (`join.html?s=CODE`): opens in any phone browser. Choose a language and read the captions.

No accounts, no app install for participants.

## Quick test (one computer, no setup)

1. Open `admin.html` in Google Chrome. Allow the microphone.
2. Press Start and speak. The text appears on the admin page.
3. Open the share link in a second tab in the same browser to see captions there.

**The admin page works only in Google Chrome on a laptop or desktop** (speech recognition isn't supported in Firefox or on most phone browsers). It also needs an internet connection. Participants can use any phone browser. Pages must be opened from a secure address (https) or `localhost`.

## Going live for participants (developer setup, one time)

1. **Realtime:** create a free project at supabase.com. In Project Settings > API, copy the URL and the `anon` key into `config.js` as `supabaseUrl` and `supabaseAnonKey`.
2. **Translation (optional):** deploy `apps-script/Code.gs` as a web app (steps are in the file) and paste its URL into `translateUrl`. Leave it empty to show captions only.
3. **Hosting:** put the folder on a static host with https, such as GitHub Pages or Netlify. Open the admin page from that address.
4. **Rehearse:** run a full session with a phone on mobile data and one on Wi-Fi.

## Files

- `admin.html`: admin page (speech, lights, share link and QR)
- `join.html`: participant page (language choice, captions, text size)
- `common.js`: live channel and translation helpers
- `config.js`: all settings (edit this file only)
- `apps-script/Code.gs`: optional free translation endpoint

## Status

Prototype. Not yet tested on a real service. Translation quality for Vietnamese, Chinese, and Malay must be checked against real sentences before use. Speaker languages other than English depend on Chrome's recognition support, which should be verified.
