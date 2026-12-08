/* Shippo "track_updated" webhook -> order status updates without anyone touching them.
   In Shippo: Settings -> Webhooks -> add  https://<site>/api/shippo-webhook?token=<SHIPPO_WEBHOOK_TOKEN>  for "Track Updated". */
import { orderByTracking, putOrder, addHistory } from "../lib/orders.mjs";
import { notify } from "../lib/notify.mjs";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
export default async (req) => {
  const token = process.env.SHIPPO_WEBHOOK_TOKEN || "";
  if (!token || new URL(req.url).searchParams.get("token") !== token) return json(401, { error: "unauthorized" });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const b = await req.json().catch(() => ({}));
  if (b.event !== "track_updated") return json(200, { ignored: true });
  const tn = String(b.data?.tracking_number || ""), st = String(b.data?.tracking_status?.status || "").toUpperCase();
  const o = tn ? await orderByTracking(tn) : null;
  if (!o) return json(200, { ignored: "unknown_tracking" });
  const map = { TRANSIT: "shipped", DELIVERED: "delivered" };
  const next = map[st];
  if (next && o.status !== next && !(o.status === "delivered" && next === "shipped")) {
    addHistory(o, next, "FedEx scan");
    if (next === "delivered") o.notified = { ...(o.notified || {}), delivered: await notify("delivered", o, new URL(req.url).origin) };
    await putOrder(o);
  }
  if (st === "RETURNED" || st === "FAILURE") { o.alert = `FedEx reports: ${st.toLowerCase()}`; await putOrder(o); }
  return json(200, { ok: true });
};
export const config = { path: "/api/shippo-webhook" };
