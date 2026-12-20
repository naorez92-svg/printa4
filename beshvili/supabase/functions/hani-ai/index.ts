// hani-ai: the Claude backend of the Hani reel editor (hani.beshvili.com).
// The app sends one prompt (+ up to 16 small JPEG contact strips) and gets Claude's text back.
// No login: protected by a shared access code (HANI_ACCESS_CODE), an origin allow-list and insert-then-count limits
// per IP and per day (same pattern as support-chat). The API key never leaves the server.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED = [
  "https://hani.beshvili.com",
  "https://www.beshvili.com",
  "https://beshvili.com",
];
const PER_IP_DAY = 40;      // a reel uses 2-3 calls
const GLOBAL_DAY = 300;     // hard cost ceiling for the whole app
const MAX_IMAGES = 16;
const MAX_IMG_B64 = 900_000; // ~650 KB per strip
const MODEL = "claude-sonnet-5-5"; // fast enough for a phone user waiting; Opus took too long per reel
// list price, USD per 1M tokens (platform.claude.com pricing, Dec 2026) – used for the per-reel cost shown to the artist
const PRICE_IN = 3, PRICE_OUT = 15;

function corsFor(origin: string | null) {
  const ok = origin && (ALLOWED.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : ALLOWED[0],
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const cors = { ...corsFor(origin), "Content-Type": "application/json" };
  const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return out({ error: "method_not_allowed" }, 405);
  if (!origin || !(ALLOWED.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin))) {
    return out({ error: "forbidden" }, 403);
  }

  const body = await req.json().catch(() => null);
  // shared access code (secret HANI_ACCESS_CODE): the origin check alone stops only browsers
  const code = Deno.env.get("HANI_ACCESS_CODE");
  if (!code) return out({ error: "not_configured" }, 503);
  if (!body || typeof body.code !== "string" || body.code.trim() !== code.trim()) return out({ error: "unauthorized" }, 401);
  const prompt = body && typeof body.prompt === "string" ? body.prompt.slice(0, 20_000) : "";
  if (!prompt) return out({ error: "bad_request" }, 400);
  const images: string[] = Array.isArray(body.images)
    ? body.images.filter((x: unknown) => typeof x === "string" && x.length < MAX_IMG_B64).slice(0, MAX_IMAGES)
    : [];

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const ipHash = await sha("hani:" + ip);
  const { error: insErr } = await admin.from("hani_ai_calls").insert({ ip_hash: ipHash, kind: images.length ? "vision" : "text" });
  if (insErr) { console.error("hani-ai counter:", insErr.message); return out({ error: "rate_limited" }, 429); }
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const [mine, all] = await Promise.all([
    admin.from("hani_ai_calls").select("*", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", dayAgo),
    admin.from("hani_ai_calls").select("*", { count: "exact", head: true }).gte("created_at", dayAgo),
  ]);
  if ((mine.count ?? 1e9) > PER_IP_DAY || (all.count ?? 1e9) > GLOBAL_DAY) return out({ error: "rate_limited" }, 429);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return out({ error: "not_configured" }, 503);
  const content: unknown[] = images.map((data) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } }));
  content.push({ type: "text", text: prompt });
  const ai = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 2000,
      system: "You are the editing brain of a lash-extension reel editor for an Israeli lash artist. Follow the user's format rules exactly and reply with JSON only.",
      messages: [{ role: "user", content }],
    }),
  });
  if (!ai.ok) {
    console.error("hani-ai anthropic:", ai.status, (await ai.text()).slice(0, 300));
    return out({ error: ai.status === 429 || ai.status === 529 ? "rate_limited" : "ai_error" }, 502);
  }
  const j = await ai.json();
  const text = (j.content || []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
  const u = j.usage || {};
  const costUsd = ((u.input_tokens || 0) * PRICE_IN + (u.output_tokens || 0) * PRICE_OUT) / 1e6;
  return out({ text, cost_usd: Math.round(costUsd * 10000) / 10000 });
});
