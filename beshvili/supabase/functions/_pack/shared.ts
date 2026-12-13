// Shared helpers for the ready-made pack store (create-pack-checkout +
// pack-payment-webhook). Payments and receipts go through Morning (Green
// Invoice). Every key lives in Supabase secrets, never in code:
//   MORNING_API_KEY_ID, MORNING_API_KEY_SECRET  – API key from Morning settings
//   MORNING_ENV            – "production" (default) or "sandbox"
//   MORNING_PLUGIN_ID      – optional clearing plugin id
//   PACK_WEBHOOK_SECRET    – optional; otherwise the notify URL is signed with
//                            a key derived from the service role key
//   OWNER_EMAIL            – optional; gets an email when a payment can't be verified
//   RESEND_API_KEY         – already used by the other email functions

export const PACKS: Record<string, { title: string; price: number; files: string[] }> = {
  shemot:    { title: "חבילת ספר שמות לכיתות ב׳–ד׳", price: 39, files: ["shemot/pack.pdf"] },
  tubishvat: { title: "חוברת ט״ו בשבט בשבת", price: 29, files: ["tubishvat/pack.pdf"] },
  bundle:    { title: "שתי החבילות: ספר שמות וט״ו בשבט", price: 55, files: ["shemot/pack.pdf", "tubishvat/pack.pdf"] },
};

export const SITE = "https://www.beshvili.com";

export function morningBases() {
  const sandbox = (Deno.env.get("MORNING_ENV") ?? "production") === "sandbox";
  return sandbox
    ? { api: "https://sandbox.d.greeninvoice.co.il/api/v1", auth: "https://api.sandbox.morning.dev/idp/v1/oauth/token" }
    : { api: "https://api.greeninvoice.co.il/api/v1", auth: "https://api.morning.co/idp/v1/oauth/token" };
}

export function morningConfigured() {
  return Boolean(Deno.env.get("MORNING_API_KEY_ID") && Deno.env.get("MORNING_API_KEY_SECRET"));
}

// OAuth 2.0 client credentials (current flow); falls back to the legacy
// /account/token endpoint, which still works in production.
export async function morningToken(): Promise<string> {
  const id = Deno.env.get("MORNING_API_KEY_ID")!;
  const secret = Deno.env.get("MORNING_API_KEY_SECRET")!;
  const { api, auth } = morningBases();
  const r = await fetch(auth, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ grant_type: "client_credentials", client_id: id, client_secret: secret }),
  });
  if (r.ok) {
    const j = await r.json().catch(() => ({}));
    const t = j?.accessToken ?? j?.access_token;
    if (t) return t;
  }
  const legacy = await fetch(`${api}/account/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, secret }),
  });
  const lj = await legacy.json().catch(() => ({}));
  if (!legacy.ok || !lj?.token) throw new Error(`morning_auth_failed ${r.status}/${legacy.status}`);
  return lj.token;
}

async function hmacHex(key: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function orderSignature(orderId: string) {
  const secret = Deno.env.get("PACK_WEBHOOK_SECRET") ??
    (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ? `pack-webhook:${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` : "");
  if (!secret) throw new Error("no signing key");
  return await hmacHex(secret, `order:${orderId}`);
}

export function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export function cors(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const ok = origin === SITE || origin === "https://beshvili.com" ||
    /^https:\/\/printa4-git-[a-z0-9-]+-naor-s-projects\.vercel\.app$/.test(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin : SITE,
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "content-type": "application/json",
  };
}
