import { createClient } from "jsr:@supabase/supabase-js@2";
import { PACKS, SITE, morningBases, morningToken, orderSignature, timingSafeEqual } from "../_pack/shared.ts";

// pack-payment-webhook — Morning calls the notify URL after a payment. Two
// checks before anything is sent:
//   1. the URL carries an HMAC of the order id that only this server can make;
//   2. the receipt Morning created is read back from Morning's own API and its
//      total must equal the order amount.
// Then the order is marked paid and the buyer gets download links (private
// storage, signed for 14 days) by email. Safe to call twice.

const DAYS14 = 14 * 24 * 3600;

function pickDocId(p: any): string | null {
  return p?.documentId ?? p?.document?.id ?? p?.data?.documentId ?? p?.data?.id ?? p?.id ?? null;
}

async function sendEmail(to: string, subject: string, html: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) throw new Error("RESEND_API_KEY missing");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ from: "בשבילי <hello@beshvili.com>", to: [to], subject, html }),
  });
  if (!r.ok) throw new Error(`resend ${r.status}`);
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

Deno.serve(async (req) => {
  const ok = () => new Response("ok", { status: 200 });
  const url = new URL(req.url);
  const orderId = url.searchParams.get("o") ?? "";
  const sig = url.searchParams.get("s") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(orderId) || !sig) return new Response("bad request", { status: 400 });
  const expected = await orderSignature(orderId).catch(() => "");
  if (!expected || !timingSafeEqual(sig, expected)) return new Response("forbidden", { status: 403 });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: order } = await admin.from("pack_orders").select("*").eq("id", orderId).single();
  if (!order) return new Response("not found", { status: 404 });
  if (order.status === "paid" && order.email_sent_at) return ok();

  let payload: any = null;
  const raw = await req.text().catch(() => "");
  try { payload = JSON.parse(raw); } catch {
    try { payload = Object.fromEntries(new URLSearchParams(raw)); } catch { payload = null; }
  }

  // Verify against Morning: read the receipt and compare the total.
  let verified = false;
  let docId = pickDocId(payload);
  let docNumber: string | null = null;
  try {
    if (docId) {
      const token = await morningToken();
      const r = await fetch(`${morningBases().api}/documents/${encodeURIComponent(String(docId))}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      const d = await r.json().catch(() => ({}));
      const total = Number(d?.amount ?? d?.total ?? d?.amountLocal ?? NaN);
      verified = r.ok && Math.abs(total - Number(order.amount)) < 0.01;
      docNumber = d?.number != null ? String(d.number) : null;
      if (!verified) console.error(`[pack-payment-webhook] verify failed doc=${docId} status=${r.status} total=${total}`);
    } else {
      console.error("[pack-payment-webhook] no document id in payload", Object.keys(payload ?? {}).join(","));
    }
  } catch (e) {
    console.error("[pack-payment-webhook] verify error", String(e).slice(0, 200));
  }

  if (!verified) {
    await admin.from("pack_orders").update({ status: "needs_review", morning_doc_id: docId ? String(docId) : null, note: "payment not verified" }).eq("id", orderId);
    const owner = Deno.env.get("OWNER_EMAIL");
    if (owner) {
      await sendEmail(owner, "בשבילי: תשלום שלא אומת אוטומטית",
        `<div dir="rtl">התקבלה הודעת תשלום להזמנה ${esc(orderId)} (${esc(order.pack_id)}, ${order.amount} ₪) שלא הצלחתי לאמת מול Morning. הקובץ לא נשלח. כדאי לבדוק ב־Morning אם התשלום עבר.</div>`).catch(() => {});
    }
    return ok(); // 200 so Morning does not retry forever; the order waits for review.
  }

  await admin.from("pack_orders").update({ status: "paid", paid_at: new Date().toISOString(), morning_doc_id: String(docId), morning_doc_number: docNumber }).eq("id", orderId);

  const pack = PACKS[order.pack_id];
  const links: string[] = [];
  for (const f of pack.files) {
    const { data, error } = await admin.storage.from("packs").createSignedUrl(f, DAYS14, { download: true });
    if (error || !data?.signedUrl) { console.error("[pack-payment-webhook] sign failed", f, error?.message); continue; }
    links.push(data.signedUrl);
  }
  if (links.length !== pack.files.length) {
    await admin.from("pack_orders").update({ note: "paid, file link failed" }).eq("id", orderId);
    return new Response("retry", { status: 500 });
  }

  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6">
  <p>שלום ${esc(order.name)},</p>
  <p>תודה על הקנייה! ${esc(pack.title)} מחכה לך:</p>
  ${links.map((l, i) => `<p><a href="${l}" style="background:#0f766e;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:bold">להורדת הקובץ${links.length > 1 ? ` ${i + 1}` : ""}</a></p>`).join("")}
  <p>הקישור פעיל 14 יום. כדאי לשמור את הקובץ במחשב. מדפיסים על A4, אפשר בשחור־לבן.</p>
  <p>הקבלה נשלחה אליך במייל נפרד מ־Morning (חשבונית ירוקה).</p>
  <p>משהו לא עובד? אפשר לענות למייל הזה או לכתוב בוואטסאפ: <a href="https://wa.me/972509139137">050-9139137</a>.</p>
  <p>נאור, בשבילי<br><a href="${SITE}">www.beshvili.com</a></p></div>`;
  try {
    await sendEmail(order.email, `הקבצים שלך מבשבילי: ${pack.title}`, html);
    await admin.from("pack_orders").update({ email_sent_at: new Date().toISOString() }).eq("id", orderId);
  } catch (e) {
    console.error("[pack-payment-webhook] email failed", String(e).slice(0, 200));
    await admin.from("pack_orders").update({ note: "paid, email failed" }).eq("id", orderId);
    return new Response("retry", { status: 500 });
  }
  return ok();
});
