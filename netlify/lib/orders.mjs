/* Order tracking records in Netlify Blobs (store "juntu-orders").
   key "o/<order no>" -> { no, email, mode, zip, session, created, status, tracking, history[], paid?, name?, phone?, ship?, items?, total? }
   key "index"        -> [order no, ...] newest first (max 500)
   Statuses: pending (checkout started), received (paid), packed, shipped, delivered, ready (pickup), picked_up, cancelled. */
export const STATUSES = ["pending", "received", "packed", "shipped", "delivered", "ready", "picked_up", "cancelled"];
const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newOrderNo(d = new Date()) {
  const ymd = d.toISOString().slice(2, 10).replace(/-/g, "");
  let r = ""; for (let i = 0; i < 4; i++) r += ALPH[Math.floor(Math.random() * ALPH.length)];
  return `JM-${ymd}-${r}`;
}
export const validNo = no => /^JM-\d{6}-[A-Z2-9]{4}$/.test(String(no || ""));
async function store() {
  const { getStore } = await import("@netlify/blobs");
  return getStore("juntu-orders");
}
export async function getOrder(no) {
  try { return await (await store()).get("o/" + no, { type: "json" }); } catch { return null; }
}
export async function putOrder(o) {
  const s = await store();
  await s.setJSON("o/" + o.no, o);
  const idx = (await s.get("index", { type: "json" })) || [];
  if (!idx.includes(o.no)) { idx.unshift(o.no); await s.setJSON("index", idx.slice(0, 500)); }
}
export async function linkTracking(tracking, no) {
  await (await store()).setJSON("t/" + tracking, { no });
}
export async function orderByTracking(tracking) {
  try { const r = await (await store()).get("t/" + tracking, { type: "json" }); return r ? await getOrder(r.no) : null; } catch { return null; }
}
export function addHistory(o, s, note) {
  if (o.status === s) return o;
  o.status = s; o.history = [...(o.history || []), { s, at: new Date().toISOString(), ...(note ? { note } : {}) }];
  return o;
}
export async function listOrders(limit = 100) {
  const s = await store();
  const idx = ((await s.get("index", { type: "json" })) || []).slice(0, limit);
  const out = [];
  for (const no of idx) { const o = await s.get("o/" + no, { type: "json" }); if (o) out.push(o); }
  return out;
}
/* If the customer priced shipping with one ZIP but entered a delivery address that costs more, flag it for the owner. */
import { site } from "./site.mjs";
export function shipMismatch(o) {
  try {
    if (o.mode !== "ship" || !o.zip || !o.ship?.postal_code) return "";
    const real = String(o.ship.postal_code).slice(0, 5);
    if (real === o.zip) return "";
    const { cfg, quote } = site();
    if (typeof quote !== "function") return "";
    const box = cfg.shipping?.flat?.boxLb || 0, items = Math.max(0, (Number(o.lb) || 0) - box);
    const a = quote(o.zip, items), b = quote(real, items);
    if (!b.ok) return `Shipping was priced for ZIP ${o.zip}, but the address is ZIP ${real}, which we don't ship to online. Call the customer before shipping.`;
    if (a.ok && b.amount > a.amount) return `Shipping was priced for ZIP ${o.zip} ($${a.amount}), but the address is ZIP ${real} ($${b.amount}). Call the customer before shipping.`;
    return "";
  } catch { return ""; }
}
/* Stripe helpers (REST, no SDK) */
export async function stripeGet(path, key) {
  const r = await fetch("https://api.stripe.com/v1/" + path, { headers: { authorization: `Bearer ${key}`, "stripe-version": "2024-06-20" } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("stripe " + r.status + " " + (j?.error?.code || ""));
  return j;
}
/* If a "pending" order has been paid in Stripe, copy the details in and mark it "received". */
export async function syncPaid(o, key) {
  if (!o || o.status !== "pending" || !o.session || !key) return o;
  try {
    const s = await stripeGet(`checkout/sessions/${encodeURIComponent(o.session)}?expand[]=line_items`, key);
    if (s.payment_status !== "paid") {
      if (s.status === "expired") { o.status = "cancelled"; o.history = [...(o.history || []), { s: "cancelled", at: new Date().toISOString(), note: "checkout expired" }]; await putOrder(o); }
      return o;
    }
    const sd = s.shipping_details || s.collected_information?.shipping_details || null;
    Object.assign(o, {
      status: "received", paid: new Date((s.created || Date.now() / 1000) * 1000).toISOString(),
      name: s.customer_details?.name || s.metadata?.customer_name || o.name || "",
      phone: s.customer_details?.phone || s.metadata?.customer_phone || o.phone || "",
      email: (s.customer_details?.email || o.email || "").toLowerCase(),
      total: (s.amount_total || 0) / 100,
      items: (s.line_items?.data || []).map(l => `${l.quantity} × ${l.description}`),
      ship: sd ? { name: sd.name, ...sd.address } : null
    });
    o.history = [...(o.history || []), { s: "received", at: new Date().toISOString() }];
    const mm = shipMismatch(o); if (mm) o.alert = mm;
    await putOrder(o);
  } catch (e) { console.error("sync_failed", o.no, String(e)); }
  return o;
}
export const publicView = o => ({
  no: o.no, mode: o.mode, status: o.status, created: o.created, tracking: o.tracking || "",
  history: (o.history || []).map(h => ({ s: h.s, at: h.at })), items: o.items || [], total: o.total ?? null,
  city: o.ship ? [o.ship.city, o.ship.state].filter(Boolean).join(", ") : ""
});
