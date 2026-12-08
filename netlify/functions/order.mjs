/* GET /api/order?no=JM-YYMMDD-XXXX&email=...  -> public order status for the customer (email must match). */
import { getOrder, syncPaid, publicView, validNo } from "../lib/orders.mjs";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export default async (req) => {
  const u = new URL(req.url);
  const no = String(u.searchParams.get("no") || "").trim().toUpperCase();
  const email = String(u.searchParams.get("email") || "").trim().toLowerCase();
  if (!validNo(no) || !email) return json(400, { error: "bad_request" });
  let o = await getOrder(no);
  if (!o || (o.email || "").toLowerCase() !== email) { await new Promise(r => setTimeout(r, 400)); return json(404, { error: "not_found" }); }
  o = await syncPaid(o, process.env.STRIPE_SECRET_KEY || "");
  return json(200, { ok: true, order: publicView(o) });
};
export const config = { path: "/api/order" };
