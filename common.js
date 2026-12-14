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

function newSessionId() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I/L
  let id = "";
  for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

// Lets pages load from the phone's saved copy when the connection is weak.
function registerWorker() {
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

const BUS_EVENTS = ["caption", "history", "hello", "heartbeat"];

// Opens the live channel for one session.
//   bus.on(event, fn)         listen for "caption", "history", "hello", "heartbeat"
//   bus.send(event, payload)  resolves true if delivered, false if not (caller should retry)
//   onStatus("connecting" | "online" | "offline") is called whenever the link changes.
// With Supabase settings in config.js, messages reach every phone and the link
// rebuilds itself if it drops. Without them, messages stay in this browser (for testing).
async function openSessionChannel(sessionId, onStatus) {
  const cfg = window.CONFIG;
  const listeners = {};
  const emit = (event, payload) => (listeners[event] || []).forEach((fn) => {
    try { fn(payload); } catch (e) { console.error(e); }
  });
  const report = (s) => { try { if (onStatus) onStatus(s); } catch (e) { console.error(e); } };
  const bus = {
    mode: "local",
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
        BUS_EVENTS.forEach((ev) => channel.on("broadcast", { event: ev }, ({ payload }) => emit(ev, payload)));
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
        const res = await channel.send({ type: "broadcast", event, payload });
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
    const bc = new BroadcastChannel("everytribe-" + sessionId);
    bc.onmessage = (e) => { const m = e.data || {}; if (m.event) emit(m.event, m.payload); };
    bus.send = async (event, payload) => { bc.postMessage({ event, payload }); return true; };
    report("online");
  }
  return bus;
}

// One translation request with a time limit.
async function translateOnce(text, target, source, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(
      window.CONFIG.translateUrl +
        "?text=" + encodeURIComponent(text) +
        "&source=" + encodeURIComponent(source) +
        "&target=" + encodeURIComponent(target),
      { signal: ctrl.signal }
    );
    if (!res.ok) throw new Error("http " + res.status);
    const data = await res.json();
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
    } catch (e) { /* try again */ }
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
function pinHash(pin) { return sha256Hex("everytribe:" + String(pin).trim()); }
