/* POST /api/stripe-webhook — Stripe tells us the moment a checkout is paid (Dalal Technologies).
   Marks the order "received", emails the customer a confirmation and emails the store a new-order alert,
   each once. Setup (Stripe → Developers → Webhooks → Add endpoint):
     URL     https://<site>/api/stripe-webhook
     Events  checkout.session.completed
   then copy the signing secret (whsec_…) into Netlify as STRIPE_WEBHOOK_SECRET.
   Emails also need RESEND_API_KEY + NOTIFY_FROM (and OWNER_EMAIL for the store alert). */
import crypto from "node:crypto";
import { getOrder, putOrder, syncPaid, validNo } from "../lib/orders.mjs";
import { notify, notifyOwner } from "../lib/notify.mjs";

const ok = (b = { received: true }, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

function verify(payload, header, secret) {
  const parts = Object.fromEntries(String(header || "").split(",").map(x => x.split("=")).filter(x => x.length === 2).map(([k, v]) => [k.trim(), v]));
  const sigs = String(header || "").split(",").filter(x => x.startsWith("v1=")).map(x => x.slice(3));
  if (!parts.t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 600) return false;   // replay window: 10 minutes
  const want = crypto.createHmac("sha256", secret).update(`${parts.t}.${payload}`).digest("hex");
  return sigs.some(s => s.length === want.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want)));
}

export default async (req) => {
  if (req.method !== "POST") return ok({ error: "method_not_allowed" }, 405);
  const secret = process.env.STRIPE_WEBHOOK_SECRET || "", key = process.env.STRIPE_SECRET_KEY || "";
  if (!secret || !key) return ok({ error: "not_configured" }, 503);
  const payload = await req.text();
  if (!verify(payload, req.headers.get("stripe-signature"), secret)) return ok({ error: "bad_signature" }, 400);
  let ev; try { ev = JSON.parse(payload); } catch { return ok({ error: "bad_json" }, 400); }
  if (ev.type !== "checkout.session.completed" && ev.type !== "checkout.session.async_payment_succeeded") return ok();
  const s = ev.data?.object || {};
  const no = String(s.client_reference_id || s.metadata?.order_no || "").toUpperCase();
  if (!validNo(no)) return ok({ ignored: "no_order_no" });
  let o = await getOrder(no);
  if (!o) return ok({ ignored: "unknown_order" });
  o = await syncPaid(o, key);
  if (o.status === "pending") return ok({ waiting: "not_paid_yet" });
  const origin = new URL(req.url).origin;
  if (!o.confirmSent) { if (await notify("received", o, origin)) { o.confirmSent = new Date().toISOString(); await putOrder(o); } }
  if (!o.ownerAlerted) { if (await notifyOwner(o, origin)) { o.ownerAlerted = new Date().toISOString(); await putOrder(o); } }
  return ok();
};
export const config = { path: "/api/stripe-webhook" };
