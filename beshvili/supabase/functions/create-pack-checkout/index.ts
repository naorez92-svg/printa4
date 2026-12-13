import { createClient } from "jsr:@supabase/supabase-js@2";
import { PACKS, SITE, cors, morningBases, morningConfigured, morningToken, orderSignature } from "../_pack/shared.ts";

// create-pack-checkout — the buyer picks a pack on /packs, gives a name and an
// email, and gets back a Morning payment page URL. Morning charges the card or
// Bit and issues the receipt itself (עוסק פטור → receipt, type 400). Morning
// then calls pack-payment-webhook, which verifies and emails the download.

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;

Deno.serve(async (req) => {
  const h = cors(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: h });
  if (!morningConfigured()) return new Response(JSON.stringify({ error: "orders_closed" }), { status: 503, headers: h });

  const body = await req.json().catch(() => null);
  const packId = String(body?.pack ?? "");
  const name = String(body?.name ?? "").trim().slice(0, 80);
  const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 254);
  const source = String(body?.source ?? "").slice(0, 60) || null;
  const pack = PACKS[packId];
  if (!pack) return new Response(JSON.stringify({ error: "bad_pack" }), { status: 400, headers: h });
  if (name.length < 2) return new Response(JSON.stringify({ error: "bad_name" }), { status: 400, headers: h });
  if (!EMAIL_RE.test(email)) return new Response(JSON.stringify({ error: "bad_email" }), { status: 400, headers: h });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Simple abuse brake: at most 5 open orders per email per hour.
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("pack_orders").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since);
  if ((count ?? 0) >= 5) return new Response(JSON.stringify({ error: "too_many" }), { status: 429, headers: h });

  const { data: order, error: insErr } = await admin.from("pack_orders")
    .insert({ pack_id: packId, amount: pack.price, name, email, source, status: "pending" })
    .select("id").single();
  if (insErr || !order) {
    console.error("[create-pack-checkout] insert failed", insErr?.message);
    return new Response(JSON.stringify({ error: "server_error" }), { status: 500, headers: h });
  }

  try {
    const token = await morningToken();
    const sig = await orderSignature(order.id);
    const notifyUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/pack-payment-webhook?o=${order.id}&s=${sig}`;
    const payload: Record<string, unknown> = {
      description: pack.title,
      type: 400, // קבלה – the document an עוסק פטור issues
      lang: "he",
      currency: "ILS",
      vatType: 0,
      amount: pack.price,
      maxPayments: 1,
      client: { name, emails: [email], add: true },
      income: [{ description: pack.title, quantity: 1, price: pack.price, currency: "ILS", vatType: 0 }],
      remarks: `הזמנה ${order.id}`,
      successUrl: `${SITE}/packs-thanks.html?o=${order.id}&p=${packId}`,
      failureUrl: `${SITE}/packs?payment=failed`,
      notifyUrl,
      custom: order.id,
    };
    const plugin = Deno.env.get("MORNING_PLUGIN_ID");
    if (plugin) payload.pluginId = plugin;

    const r = await fetch(`${morningBases().api}/payments/form`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    const j = await r.json().catch(() => ({}));
    // A 2xx can still carry errorCode in the body.
    const url = typeof j?.url === "string" ? j.url : j?.url?.he ?? j?.url?.origin;
    if (!r.ok || j?.errorCode || !url) {
      console.error(`[create-pack-checkout] morning ${r.status} errorCode=${j?.errorCode ?? ""} ${String(j?.errorMessage ?? "").slice(0, 200)}`);
      await admin.from("pack_orders").update({ status: "failed", note: `form ${r.status} ${j?.errorCode ?? ""}` }).eq("id", order.id);
      return new Response(JSON.stringify({ error: "payment_unavailable" }), { status: 502, headers: h });
    }
    await admin.from("pack_orders").update({ checkout_url: url }).eq("id", order.id);
    return new Response(JSON.stringify({ url }), { status: 200, headers: h });
  } catch (e) {
    console.error("[create-pack-checkout] error", String(e).slice(0, 200));
    await admin.from("pack_orders").update({ status: "failed", note: "exception" }).eq("id", order.id);
    return new Response(JSON.stringify({ error: "payment_unavailable" }), { status: 502, headers: h });
  }
});
