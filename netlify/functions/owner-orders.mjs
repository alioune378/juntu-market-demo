/* Owner order desk (PIN = OWNER_PIN).
   GET  /api/owner-orders            -> recent orders (pending ones are checked against Stripe)
   POST /api/owner-orders {no, status, tracking}  -> update status / FedEx tracking number */
import { listOrders, getOrder, putOrder, syncPaid, STATUSES, validNo } from "../lib/orders.mjs";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const envPin = () => (globalThis.Netlify?.env?.get?.("OWNER_PIN")) || process.env.OWNER_PIN || "";
export default async (req) => {
  const pin = envPin();
  if (!pin) return json(503, { error: "not_configured" });
  if ((req.headers.get("x-owner-pin") || "") !== pin) { await new Promise(r => setTimeout(r, 800)); return json(401, { error: "wrong_pin" }); }
  const key = process.env.STRIPE_SECRET_KEY || "";
  try {
    if (req.method === "GET") {
      const all = await listOrders(100);
      let checks = 0;
      for (let i = 0; i < all.length; i++) {
        if (all[i].status === "pending" && checks < 15) { checks++; all[i] = await syncPaid(all[i], key); }
      }
      return json(200, { ok: true, orders: all.filter(o => o.status !== "pending" && o.status !== "cancelled") });
    }
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const no = String(b.no || "").toUpperCase();
      if (!validNo(no) || !STATUSES.includes(b.status) || b.status === "pending") return json(400, { error: "bad_request" });
      const tracking = String(b.tracking ?? "").replace(/\s+/g, "");
      if (tracking && !/^\d{12,22}$/.test(tracking)) return json(400, { error: "bad_tracking" });
      if (b.status === "shipped" && !tracking) return json(400, { error: "tracking_required" });
      const o = await getOrder(no);
      if (!o) return json(404, { error: "not_found" });
      if (tracking) o.tracking = tracking;
      if (o.status !== b.status) { o.status = b.status; o.history = [...(o.history || []), { s: b.status, at: new Date().toISOString() }]; }
      await putOrder(o);
      return json(200, { ok: true, order: o });
    }
    return json(405, { error: "method_not_allowed" });
  } catch (e) { console.error("owner_orders", String(e)); return json(503, { error: "storage_unavailable" }); }
};
export const config = { path: "/api/owner-orders" };
