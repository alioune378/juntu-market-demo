/* POST /api/labels  (owner PIN)
   { no }               -> buy the FedEx label for one paid shipping order (once), save tracking, email the customer
   { no, reprint:true } -> fresh label link for an order that already has one
   GET /api/labels      -> { enabled } (is Shippo configured?) */
import { getOrder, putOrder, linkTracking, addHistory, validNo } from "../lib/orders.mjs";
import { buyLabel, labelUrl, shippoKey } from "../lib/shippo.mjs";
import { notify } from "../lib/notify.mjs";
import { site } from "../lib/site.mjs";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const envPin = () => (globalThis.Netlify?.env?.get?.("OWNER_PIN")) || process.env.OWNER_PIN || "";
export default async (req) => {
  const pin = envPin();
  if (!pin) return json(503, { error: "not_configured" });
  if ((req.headers.get("x-owner-pin") || "") !== pin) { await new Promise(r => setTimeout(r, 800)); return json(401, { error: "wrong_pin" }); }
  const enabled = /^shippo_(test|live)_/.test(shippoKey());
  if (req.method === "GET") return json(200, { enabled, test: shippoKey().startsWith("shippo_test_") });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!enabled) return json(503, { error: "labels_off" });
  const b = await req.json().catch(() => ({}));
  const no = String(b.no || "").toUpperCase();
  if (!validNo(no)) return json(400, { error: "bad_request" });
  const o = await getOrder(no);
  if (!o) return json(404, { error: "not_found" });
  if (o.mode !== "ship") return json(400, { error: "not_shipping" });
  if (["pending", "cancelled"].includes(o.status)) return json(400, { error: "not_paid" });
  if (!o.label && /priced for ZIP/.test(o.alert || "") && !b.force) return json(409, { error: "zip_mismatch" });
  try {
    if (o.label?.txId) {                       // never buy twice
      if (b.reprint) { o.label.url = await labelUrl(o.label.txId); await putOrder(o); }
      return json(200, { ok: true, order: o, existing: true });
    }
    const { cfg } = site();
    const l = await buyLabel(cfg, o);
    o.tracking = l.tracking;
    o.label = { txId: l.txId, url: l.labelUrl, service: l.service, cost: l.cost, at: new Date().toISOString(), printed: false };
    addHistory(o, "packed", "FedEx label created");
    await putOrder(o);
    await linkTracking(l.tracking, o.no);
    o.notified = { ...(o.notified || {}), shipped: await notify("shipped", o, new URL(req.url).origin) };
    await putOrder(o);
    return json(200, { ok: true, order: o });
  } catch (e) {
    console.error("label_error", no, e.code || e.message, JSON.stringify(e.detail || "").slice(0, 500));
    return json(502, { error: e.code || "label_failed" });
  }
};
export const config = { path: "/api/labels" };
