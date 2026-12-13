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
