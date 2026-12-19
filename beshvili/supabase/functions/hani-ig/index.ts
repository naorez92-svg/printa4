// hani-ig: lets the Hani reel editor connect the artist's Instagram (business/creator) account
// and publish a finished reel straight to it (Instagram API with Instagram Login).
//
// The app keeps a random device key in localStorage; only its SHA-256 is stored here.
//   GET  ?login=1                    → new one-time state, redirect to Instagram's consent screen
//   GET  ?code=…&state=…             → Instagram's redirect back; token parked with a one-time claim secret
//   POST {action:"claim",key,claim}  → the browser that finished the login takes the token for its device key
//   POST {action:"status",key}       → connected? username, account type
//   POST {action:"upload",key}       → signed upload URL in the private hani-reels bucket
//   POST {action:"publish",key,path,caption} → creates the REELS container, returns its id
//   POST {action:"check",key,container}      → when Instagram finished processing: publishes, returns permalink
//   POST {action:"disconnect",key}
// Secrets: META_IG_APP_ID, META_IG_APP_SECRET (Instagram app of the Meta developer app), HANI_ACCESS_CODE.
// Every POST carries the shared access code.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const APP_URL = "https://hani.beshvili.com/hani/";
const ALLOWED = ["https://hani.beshvili.com", "https://www.beshvili.com", "https://beshvili.com"];
const GRAPH = "https://graph.instagram.com/v23.0";
const SCOPES = "instagram_business_basic,instagram_business_content_publish";
const SELF = `${Deno.env.get("SUPABASE_URL")}/functions/v1/hani-ig`;

const allowedOrigin = (o: string | null) => !!o && (ALLOWED.includes(o) || /^http:\/\/localhost(:\d+)?$/.test(o));
async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
function randomToken() {
  const a = new Uint8Array(24); crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}
const validKey = (k: unknown): k is string => typeof k === "string" && /^[A-Za-z0-9_-]{32,80}$/.test(k);
const back = (q: string) => Response.redirect(APP_URL + "?" + q, 302);

async function igJson(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error((j.error && (j.error.message || j.error_message)) || j.error_message || `http_${r.status}`);
  return j;
}

Deno.serve(async (req) => {
  const appId = Deno.env.get("META_IG_APP_ID");
  const appSecret = Deno.env.get("META_IG_APP_SECRET");
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const url = new URL(req.url);

  // ---------- browser redirects (no origin header) ----------
  if (req.method === "GET") {
    const state = url.searchParams.get("state");
    if (url.searchParams.get("login")) {
      if (!appId || !appSecret) return back("ig=not_configured");
      const st = randomToken();
      await admin.from("hani_ig_pending").delete().lt("created_at", new Date(Date.now() - 3600_000).toISOString());
      await admin.from("hani_ig_pending").insert({ state: st });
      const auth = new URL("https://www.instagram.com/oauth/authorize");
      auth.searchParams.set("client_id", appId);
      auth.searchParams.set("redirect_uri", SELF);
      auth.searchParams.set("response_type", "code");
      auth.searchParams.set("scope", SCOPES);
      auth.searchParams.set("state", st);
      auth.searchParams.set("enable_fb_login", "0");
      return Response.redirect(auth.toString(), 302);
    }
    const code = url.searchParams.get("code");
    if (url.searchParams.get("error")) return back("ig=cancelled");
    if (!code || !state || !appId || !appSecret) return back("ig=error");
    const { data: pend } = await admin.from("hani_ig_pending").select("*").eq("state", state).maybeSingle();
    if (!pend || pend.claim || Date.now() - new Date(pend.created_at).getTime() > 15 * 60_000) return back("ig=error");
    try {
      const form = new URLSearchParams({
        client_id: appId, client_secret: appSecret, grant_type: "authorization_code",
        redirect_uri: SELF, code: code.replace(/#_$/, ""),
      });
      const short = await igJson("https://api.instagram.com/oauth/access_token", { method: "POST", body: form });
      const long = await igJson(
        `https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(appSecret)}&access_token=${encodeURIComponent(short.access_token)}`,
      );
      const me = await igJson(`${GRAPH}/me?fields=user_id,username,account_type&access_token=${encodeURIComponent(long.access_token)}`);
      // the token is handed only to the browser that finished this login, via a one-time claim secret
      const claim = randomToken();
      const { error } = await admin.from("hani_ig_pending").update({
        claim,
        ig_user_id: String(me.user_id || short.user_id),
        username: me.username || null,
        account_type: me.account_type || null,
        access_token: long.access_token,
        token_expires_at: new Date(Date.now() + (long.expires_in || 5_184_000) * 1000).toISOString(),
      }).eq("state", state);
      if (error) throw new Error(error.message);
      return back("ig=claim&c=" + claim);
    } catch (e) {
      console.error("hani-ig callback:", String(e).slice(0, 300));
      return back("ig=error");
    }
  }

  // ---------- app API ----------
  const origin = req.headers.get("origin");
  const cors = {
    "Access-Control-Allow-Origin": allowedOrigin(origin) ? origin! : ALLOWED[0],
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: cors });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST" || !allowedOrigin(origin)) return out({ error: "forbidden" }, 403);
  const body = await req.json().catch(() => null);
  if (!body || !validKey(body.key)) return out({ error: "bad_request" }, 400);
  const keyHash = await sha(body.key);
  const action = String(body.action || "");
  const accessCode = Deno.env.get("HANI_ACCESS_CODE");
  if (!accessCode || body.code !== accessCode) return out({ error: "unauthorized" }, 401);

  if (action === "claim") {
    const c = String(body.claim || "");
    if (!/^[0-9a-f]{48}$/.test(c)) return out({ error: "bad_request" }, 400);
    const { data: pend } = await admin.from("hani_ig_pending").select("*").eq("claim", c).maybeSingle();
    if (!pend || !pend.access_token || Date.now() - new Date(pend.created_at).getTime() > 30 * 60_000) return out({ error: "expired" }, 410);
    await admin.from("hani_ig_pending").delete().eq("state", pend.state);
    const { error } = await admin.from("hani_ig_accounts").upsert({
      key_hash: keyHash, ig_user_id: pend.ig_user_id, username: pend.username, account_type: pend.account_type,
      access_token: pend.access_token, token_expires_at: pend.token_expires_at, updated_at: new Date().toISOString(),
    });
    if (error) return out({ error: "ig_error" }, 502);
    return out({ connected: true, username: pend.username });
  }

  const { data: acct } = await admin.from("hani_ig_accounts").select("*").eq("key_hash", keyHash).maybeSingle();
  if (action === "status") {
    return out({ configured: !!(appId && appSecret), connected: !!acct, username: acct?.username ?? null, account_type: acct?.account_type ?? null });
  }
  if (action === "disconnect") {
    await admin.from("hani_ig_accounts").delete().eq("key_hash", keyHash);
    return out({ ok: true });
  }
  if (!acct) return out({ error: "not_connected" }, 401);

  // keep the 60-day token alive while she keeps using the app
  let token: string = acct.access_token;
  if (acct.token_expires_at && new Date(acct.token_expires_at).getTime() - Date.now() < 15 * 86_400_000) {
    try {
      const r = await igJson(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
      token = r.access_token;
      await admin.from("hani_ig_accounts").update({
        access_token: token, token_expires_at: new Date(Date.now() + (r.expires_in || 5_184_000) * 1000).toISOString(), updated_at: new Date().toISOString(),
      }).eq("key_hash", keyHash);
    } catch (e) { console.error("hani-ig refresh:", String(e).slice(0, 200)); }
  }
  const bucket = admin.storage.from("hani-reels");

  try {
    if (action === "upload") {
      // at most 10 uploads a day per connected account
      const { count } = await admin.from("hani_ig_posts").select("*", { count: "exact", head: true })
        .eq("key_hash", keyHash).gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
      if ((count ?? 0) >= 10) return out({ error: "daily_limit" }, 429);
      const { data: stale } = await admin.from("hani_ig_posts").select("id,storage_path").eq("key_hash", keyHash)
        .neq("status", "published").lt("created_at", new Date(Date.now() - 6 * 3600_000).toISOString());
      for (const r of stale || []) { if (r.storage_path) await bucket.remove([r.storage_path]); await admin.from("hani_ig_posts").update({ status: "abandoned", storage_path: null }).eq("id", r.id); }
      const path = `${keyHash.slice(0, 16)}/${crypto.randomUUID()}.mp4`;
      const { data, error } = await bucket.createSignedUploadUrl(path);
      if (error || !data) throw new Error(error?.message || "upload_url");
      await admin.from("hani_ig_posts").insert({ key_hash: keyHash, ig_user_id: acct.ig_user_id, storage_path: path, status: "uploading" });
      return out({ path, uploadUrl: data.signedUrl });
    }
    if (action === "publish") {
      const path = String(body.path || "");
      if (!path.startsWith(keyHash.slice(0, 16) + "/")) return out({ error: "bad_request" }, 400);
      const { data: row } = await admin.from("hani_ig_posts").select("container_id,status").eq("storage_path", path).eq("key_hash", keyHash).maybeSingle();
      if (!row) return out({ error: "not_found" }, 404);
      if (row.container_id) return out({ container: row.container_id });
      const caption = String(body.caption || "").slice(0, 2200);
      const { data: signed, error } = await bucket.createSignedUrl(path, 3600);
      if (error || !signed) throw new Error(error?.message || "signed_url");
      const form = new URLSearchParams({
        media_type: "REELS", video_url: signed.signedUrl, caption, share_to_feed: "true", access_token: token,
      });
      const c = await igJson(`${GRAPH}/${acct.ig_user_id}/media`, { method: "POST", body: form });
      await admin.from("hani_ig_posts").update({ container_id: c.id, status: "processing" }).eq("storage_path", path);
      return out({ container: c.id });
    }
    if (action === "check") {
      const container = String(body.container || "");
      if (!/^\d+$/.test(container)) return out({ error: "bad_request" }, 400);
      const { data: post } = await admin.from("hani_ig_posts").select("*").eq("container_id", container).eq("key_hash", keyHash).maybeSingle();
      if (!post) return out({ error: "not_found" }, 404);
      if (post.status === "published") return out({ done: true, permalink: post.permalink });
      let st: { status_code?: string; status?: string };
      try { st = await igJson(`${GRAPH}/${container}?fields=status_code,status&access_token=${encodeURIComponent(token)}`); }
      catch (e) {
        if (/session|token|OAuth|190/i.test(String(e))) return out({ error: "not_connected" }, 401);
        return out({ pending: true }); // a passing Graph hiccup: keep waiting
      }
      if (st.status_code === "PUBLISHED") {
        await admin.from("hani_ig_posts").update({ status: "published" }).eq("id", post.id);
        if (post.storage_path) await bucket.remove([post.storage_path]);
        return out({ done: true, permalink: post.permalink });
      }
      if (st.status_code === "ERROR" || st.status_code === "EXPIRED") {
        await admin.from("hani_ig_posts").update({ status: "error" }).eq("id", post.id);
        if (post.storage_path) await bucket.remove([post.storage_path]);
        return out({ error: "ig_processing_failed", detail: String(st.status || "").slice(0, 200) });
      }
      if (st.status_code !== "FINISHED") return out({ pending: true });
      const pub = await igJson(`${GRAPH}/${acct.ig_user_id}/media_publish`, {
        method: "POST", body: new URLSearchParams({ creation_id: container, access_token: token }),
      });
      let permalink: string | null = null;
      try { permalink = (await igJson(`${GRAPH}/${pub.id}?fields=permalink&access_token=${encodeURIComponent(token)}`)).permalink || null; } catch (_) { /* optional */ }
      await admin.from("hani_ig_posts").update({ media_id: pub.id, permalink, status: "published" }).eq("id", post.id);
      if (post.storage_path) await bucket.remove([post.storage_path]);
      return out({ done: true, permalink });
    }
    return out({ error: "bad_request" }, 400);
  } catch (e) {
    console.error("hani-ig", action, String(e).slice(0, 300));
    return out({ error: "ig_error", detail: String(e).slice(0, 200) }, 502);
  }
});
