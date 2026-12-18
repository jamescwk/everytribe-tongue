// Shared helpers: live channel (with reconnect), translation (with retry), safe storage.

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function loadJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
}
function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full or blocked */ }
}
function removeKey(key) {
  try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
}

// ---------- Keeping stored sessions for a limited time ----------
// Everything about a session (lines, verses, settings, keys) lives in this browser under keys that end in
// the session code, for example "et-history-ABCDE12345". A small list remembers when each session began.
// A session older than cfg.retentionDays is wiped every time a page opens and once an hour after that.
const SESSION_LIST = "et-sessions";
const sessionKeys = (id) => {
  const out = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && /^et-/.test(k) && k.endsWith("-" + id)) out.push(k); } } catch (e) { /* ignore */ }
  return out;
};
function forgetSession(id) {
  if (!id) return;
  sessionKeys(id).forEach(removeKey);
  const list = loadJSON(SESSION_LIST, {}) || {};
  if (id in list) { delete list[id]; saveJSON(SESSION_LIST, list); }
}
// Remember when a session began. Call once per page load.
function trackSession(id, startedAt) {
  const list = loadJSON(SESSION_LIST, {}) || {};
  if (!list[id]) { list[id] = startedAt || Date.now(); saveJSON(SESSION_LIST, list); }
}
// Wipe sessions older than `days`. `keepId` (the session in use) is never wiped. Returns the codes wiped.
function pruneSessions(days, keepId) {
  const limit = Number(days);
  if (!limit || limit <= 0) return [];
  const list = loadJSON(SESSION_LIST, {}) || {};
  // Leftovers from before this list existed: start counting from now.
  try {
    const seen = new Set();
    for (let i = 0; i < localStorage.length; i++) { const m = /^et-.+-([A-Z0-9]{6,12})$/.exec(localStorage.key(i) || ""); if (m) seen.add(m[1]); }
    seen.forEach((id) => { if (!list[id]) list[id] = Date.now(); });
  } catch (e) { /* ignore */ }
  const cutoff = Date.now() - limit * 86400000;
  const gone = Object.keys(list).filter((id) => id !== keepId && list[id] < cutoff);
  gone.forEach((id) => { sessionKeys(id).forEach(removeKey); delete list[id]; });
  saveJSON(SESSION_LIST, list);
  return gone;
}

function newSessionId() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I/L
  let id = "";
  // 10 characters. Uses the browser's secure random numbers where available.
  const rnd = new Uint32Array(10);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(rnd);
  else for (let i = 0; i < 10; i++) rnd[i] = Math.floor(Math.random() * 4294967296);
  for (let i = 0; i < 10; i++) id += chars[rnd[i] % chars.length];
  return id;
}

// Lets pages load from the phone's saved copy when the connection is weak.
function registerWorker() {
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

// ---------- Signed captions ----------
// The admin signs every caption with a private key that never leaves the admin laptop.
// The public half travels inside the participant link (after the # sign), so phones can check
// that a caption really came from the admin. Someone who only has the link cannot forge one.
const SIGNED_EVENTS = ["caption", "history", "heartbeat", "langs", "verse"];
const cryptoOk = () => !!(window.crypto && crypto.subtle);
const b64u = {
  enc(buf) {
    let s = ""; new Uint8Array(buf).forEach((b) => { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  },
  dec(str) {
    str = str.replace(/-/g, "+").replace(/_/g, "/");
    while (str.length % 4) str += "=";
    const s = atob(str), a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
};
const ECDSA = { name: "ECDSA", namedCurve: "P-256" };
async function makeSessionKeys() {
  const kp = await crypto.subtle.generateKey(ECDSA, true, ["sign", "verify"]);
  return { pub: b64u.enc(await crypto.subtle.exportKey("raw", kp.publicKey)), priv: await crypto.subtle.exportKey("jwk", kp.privateKey) };
}
const importSigner = (jwk) => crypto.subtle.importKey("jwk", jwk, ECDSA, false, ["sign"]);
const importVerifier = (pub) => crypto.subtle.importKey("raw", b64u.dec(pub), ECDSA, false, ["verify"]);
const signedText = (sessionId, event, d) => new TextEncoder().encode(sessionId + "|" + event + "|" + d);

const BUS_EVENTS = ["caption", "history", "hello", "heartbeat", "langs", "verse"];

// Opens the live channel for one session.
//   auth (optional, may be a promise): { signer } on the admin side signs captions;
//   { verifier } on the phone side drops any caption that is not signed by the admin.
//   bus.on(event, fn)         listen for "caption", "history", "hello", "heartbeat", "langs"
//   bus.send(event, payload)  resolves true if delivered, false if not (caller should retry)
//   onStatus("connecting" | "online" | "offline") is called whenever the link changes.
// With Supabase settings in config.js, messages reach every phone and the link
// rebuilds itself if it drops. Without them, messages stay in this browser (for testing).
async function openSessionChannel(sessionId, onStatus, authIn) {
  const cfg = window.CONFIG;
  let auth;
  try { auth = await authIn; } catch (e) { auth = undefined; }
  const listeners = {};
  const emit = (event, payload) => (listeners[event] || []).forEach((fn) => {
    try { fn(payload); } catch (e) { console.error(e); }
  });
  // Outgoing: the admin signs captions. Incoming: phones check the signature.
  async function wrapOut(event, payload) {
    if (!(auth && auth.signer && SIGNED_EVENTS.includes(event))) return payload;
    const d = JSON.stringify(payload);
    const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, auth.signer, signedText(sessionId, event, d));
    return { d, s: b64u.enc(sig) };
  }
  async function unwrapIn(event, raw) {
    if (!SIGNED_EVENTS.includes(event)) return { ok: true, payload: raw };
    const signed = raw && typeof raw.d === "string" && typeof raw.s === "string";
    if (!signed) return auth && auth.verifier ? { ok: false } : { ok: true, payload: raw };
    if (auth && auth.verifier) {
      let good = false;
      try { good = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, auth.verifier, b64u.dec(raw.s), signedText(sessionId, event, raw.d)); } catch (e) { good = false; }
      if (!good) return { ok: false };
    }
    try { return { ok: true, payload: JSON.parse(raw.d) }; } catch (e) { return { ok: false }; }
  }
  const receive = (event, raw) => {
    unwrapIn(event, raw).then((r) => { if (r.ok) emit(event, r.payload); else bus.rejected++; });
  };
  const report = (s) => { try { if (onStatus) onStatus(s); } catch (e) { console.error(e); } };
  const bus = {
    mode: "local",
    rejected: 0,   // messages dropped because the signature was missing or wrong
    verified: !!(auth && auth.verifier),
    on(event, fn) { (listeners[event] = listeners[event] || []).push(fn); return bus; },
    send: async () => false
  };

  if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
    bus.mode = "live";
    let client = null, channel = null, createClient = null;
    let state = "connecting", lastChange = Date.now();

    const setState = (s) => {
      if (s === state) return;
      state = s; lastChange = Date.now(); report(s);
    };

    async function connect() {
      try {
        if (!createClient) {
          ({ createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"));
        }
        client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
        channel = client.channel("session-" + sessionId);
        BUS_EVENTS.forEach((ev) => channel.on("broadcast", { event: ev }, ({ payload }) => receive(ev, payload)));
        channel.subscribe((st) => {
          if (st === "SUBSCRIBED") setState("online");
          else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT" || st === "CLOSED") setState("offline");
        });
      } catch (e) {
        setState("offline");
      }
    }
    function teardown() {
      try { if (client) client.removeAllChannels(); } catch (e) { /* ignore */ }
      client = null; channel = null;
    }

    bus.send = async (event, payload) => {
      if (state !== "online" || !channel) return false;
      try {
        const res = await channel.send({ type: "broadcast", event, payload: await wrapOut(event, payload) });
        return res === "ok";
      } catch (e) {
        return false;
      }
    };

    // Watchdog: if the link has been down for a while and the browser says it is online, rebuild it.
    setInterval(() => {
      if (state !== "online" && navigator.onLine !== false && Date.now() - lastChange > 12000) {
        teardown();
        lastChange = Date.now();
        report("connecting");
        connect();
      }
    }, 4000);
    window.addEventListener("online", () => { if (state !== "online") lastChange = 0; });
    window.addEventListener("offline", () => setState("offline"));

    report("connecting");
    connect();
  } else {
    const bc = new BroadcastChannel("kinspeak-" + sessionId);
    bc.onmessage = (e) => { const m = e.data || {}; if (m.event) receive(m.event, m.payload); };
    bus.send = async (event, payload) => { try { bc.postMessage({ event, payload: await wrapOut(event, payload) }); return true; } catch (e) { return false; } };
    report("online");
  }
  return bus;
}

// The translation service asks for a key. The admin gets it once from a setup link and the
// browser keeps it. "translateIssue" says why the last request was refused ("unauthorized" or "limit").
const TRANSLATE_KEY = "et-translate-key";
function translateKey() { try { return localStorage.getItem(TRANSLATE_KEY) || ""; } catch (e) { return ""; } }
let translateIssue = "";

// One translation request with a time limit.
async function translateOnce(text, target, source, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(
      window.CONFIG.translateUrl +
        "?text=" + encodeURIComponent(text) +
        "&source=" + encodeURIComponent(source) +
        "&target=" + encodeURIComponent(target) +
        (translateKey() ? "&key=" + encodeURIComponent(translateKey()) : ""),
      { signal: ctrl.signal }
    );
    if (!res.ok) throw new Error("http " + res.status);
    const data = await res.json();
    if (data && data.error) { translateIssue = String(data.error); throw new Error(translateIssue); }
    translateIssue = "";
    return data && typeof data.translation === "string" ? data.translation : "";
  } finally {
    clearTimeout(timer);
  }
}

// Translates one sentence. Returns the text, or "" if it could not be translated
// (the caller keeps the line and tries again later).
async function translateText(text, target, source) {
  if (!window.CONFIG.translateUrl || !text) return "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out = await translateOnce(text, target, source, 9000);
      if (out) return out;
    } catch (e) { /* try again, unless the service refused us */ }
    if (translateIssue === "unauthorized" || translateIssue === "limit") return "";
    await sleep(600 * (attempt + 1));
  }
  return "";
}

// Keeps the screen awake (phones while reading, laptop while speaking). Best effort.
function keepAwake() {
  let lock = null;
  async function request() {
    try {
      if ("wakeLock" in navigator && document.visibilityState === "visible") {
        lock = await navigator.wakeLock.request("screen");
      }
    } catch (e) { /* not supported or refused */ }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") request(); });
  request();
  return { release() { try { if (lock) lock.release(); } catch (e) { /* ignore */ } lock = null; } };
}


// SHA-256 as hex text. Written out by hand so it also works on non-https pages.
function sha256Hex(str) {
  const bytes = new TextEncoder().encode(str);
  const K = [];
  for (let n = 2, c = 0; c < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (prime) { K[c++] = Math.floor((Math.pow(n, 1 / 3) % 1) * 4294967296) >>> 0; }
  }
  const H = [];
  for (let n = 2, c = 0; c < 8; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (prime) { H[c++] = Math.floor((Math.pow(n, 1 / 2) % 1) * 4294967296) >>> 0; }
  }
  const l = bytes.length, total = (((l + 9 + 63) >> 6) << 6);
  const buf = new Uint8Array(total);
  buf.set(bytes); buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, Math.floor((l * 8) / 4294967296));
  dv.setUint32(total - 4, (l * 8) >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, cc, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & cc) ^ (b & cc);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = cc; cc = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + cc) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H.map((x) => x.toString(16).padStart(8, "0")).join("");
}
function pinHash(pin) { return sha256Hex("kinspeak:" + String(pin).trim()); }
