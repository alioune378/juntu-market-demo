/* POST /api/ship-rates  { zip, items:[{id,qty}] } -> { options:[{ id, name, amount, days }] }
   The faster FedEx services (config.shipping.express) priced live for this ZIP and cart weight.
   Ground keeps its flat price and is computed in the browser, so it is not returned here.
   Empty list when Shippo is not set up, the ZIP can't be shipped to online, or FedEx has no quote. */
import { site } from "../lib/site.mjs";
import { expressRates, expressOn } from "../lib/shippo.mjs";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const { cfg, quote, products } = site();
  if (!expressOn(cfg) || typeof quote !== "function") return json(200, { options: [] });
  const b = await req.json().catch(() => ({}));
  const zip = String(b.zip || "").trim();
  const items = Array.isArray(b.items) ? b.items.slice(0, 80) : [];
  let itemsLb = 0;
  for (const it of items) {
    const p = products.get(String(it?.id || "")), q = Math.floor(Number(it?.qty));
    if (!p || !(q >= 1 && q <= 99)) return json(400, { error: "invalid_item" });
    itemsLb += q * (Number(p.wt) || 1);
  }
  if (!itemsLb) return json(400, { error: "empty_cart" });
  const q = quote(zip, itemsLb);                    // same ZIP and weight rules as Ground (no AK/HI/PR, max 30 lb)
  if (!q.ok) return json(200, { options: [], reason: q.reason });
  try { return json(200, { options: await expressRates(cfg, zip, q.lb), lb: q.lb }); }
  catch (e) { console.error("ship_rates_error", zip, e.message, JSON.stringify(e.detail || "").slice(0, 300)); return json(200, { options: [] }); }
};
export const config = { path: "/api/ship-rates" };
