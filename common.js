// Shared helpers: live message channel and translation.

// Opens a live channel for one session.
// With Supabase configured, messages go to every phone.
// Without it, messages stay in this browser (for testing on one computer).
async function openSessionChannel(sessionId, onMessage) {
  const cfg = window.CONFIG;
  if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    const client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const channel = client.channel("session-" + sessionId);
    channel.on("broadcast", { event: "caption" }, ({ payload }) => onMessage(payload));
    await new Promise((resolve, reject) => {
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") resolve();
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") reject(new Error(status));
      });
    });
    return {
      send(payload) {
        channel.send({ type: "broadcast", event: "caption", payload });
      },
      mode: "live"
    };
  }

  const bc = new BroadcastChannel("everytribe-" + sessionId);
  bc.onmessage = (e) => onMessage(e.data);
  return {
    send(payload) {
      bc.postMessage(payload);
      onMessage(payload); // so the admin's own screen also shows it
    },
    mode: "local"
  };
}

// Translates one sentence from the speaker's language into one target language.
// Returns "" if unavailable.
async function translateText(text, target, source) {
  const url = window.CONFIG.translateUrl;
  if (!url || !text) return "";
  try {
    const res = await fetch(
      url + "?text=" + encodeURIComponent(text) +
      "&source=" + encodeURIComponent(source) +
      "&target=" + encodeURIComponent(target)
    );
    const data = await res.json();
    return data.translation || "";
  } catch (err) {
    return "";
  }
}

function newSessionId() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I/L
  let id = "";
  for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}
