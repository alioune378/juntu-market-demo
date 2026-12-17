/* FedEx labels through the Shippo API (REST, no SDK). Key: SHIPPO_API_KEY (shippo_test_… or shippo_live_…). */
const API = "https://api.goshippo.com";
export const shippoKey = () => process.env.SHIPPO_API_KEY || "";
async function call(method, path, body) {
  const r = await fetch(API + path, { method, headers: { authorization: `ShippoToken ${shippoKey()}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error("shippo " + r.status), { detail: j });
  return j;
}
export function pickBox(cfg, lb) {
  const boxes = cfg.shipping?.labels?.boxes || [];
  return boxes.find(b => lb <= b.upToLb) || boxes[boxes.length - 1];
}
export function fromAddress(cfg) {
  const s = cfg.store || {};
  return { name: s.name || "Juntu African Market", company: s.legal || "", street1: s.street, city: s.city, state: s.regionCode, zip: s.zip, country: "US", phone: s.phone, email: "" };
}
/* Faster FedEx services (config.shipping.express) priced live for a ZIP code from the owner's FedEx account.
   Returns [{ id, name, amount, days }] in config order; [] when Shippo or the services are not set up.
   Quotes are cached for 15 minutes so the cart and the checkout charge the same price. */
export const expressOn = cfg => cfg.shipping?.express?.enabled === true && (cfg.shipping.express.services || []).length > 0 && /^shippo_(test|live)_/.test(shippoKey());
const QUOTES = new Map();
export async function expressRates(cfg, zip, lb) {
  if (!expressOn(cfg) || !/^\d{5}$/.test(String(zip))) return [];
  lb = Math.max(1, Number(lb) || 1);
  const key = `${zip}|${lb}`, hit = QUOTES.get(key);
  if (hit && Date.now() - hit.at < 15 * 60 * 1000) return hit.list;
  const X = cfg.shipping.express, box = pickBox(cfg, lb);
  const shipment = await call("POST", "/shipments/", {
    address_from: fromAddress(cfg),
    address_to: { zip: String(zip), country: "US", is_residential: true },
    parcels: [{ length: String(box.length), width: String(box.width), height: String(box.height), distance_unit: "in", weight: String(lb), mass_unit: "lb" }],
    async: false
  });
  const all = (shipment.rates || []).filter(r => String(r.provider || "").toLowerCase().includes("fedex"));
  const handling = Number(X.handling) || 0;
  const list = [];
  for (const s of X.services) {
    const r = all.filter(x => x.servicelevel?.token === s.token).sort((a, b) => Number(a.amount) - Number(b.amount))[0];
    if (r && Number(r.amount) > 0) list.push({ id: s.token, name: s.name, amount: Math.round((Number(r.amount) + handling) * 100) / 100, days: Number(r.estimated_days) || s.days || null });
  }
  QUOTES.set(key, { at: Date.now(), list });
  if (QUOTES.size > 500) QUOTES.delete(QUOTES.keys().next().value);
  return list;
}
/* Buys the FedEx label for an order: the faster service the customer paid for (o.service), otherwise the cheapest preferred Ground service. Returns { tracking, labelUrl, txId, service, cost }. */
export async function buyLabel(cfg, o) {
  const L = cfg.shipping?.labels || {};
  if (!o.ship || !o.ship.line1) throw Object.assign(new Error("no_address"), { code: "no_address" });
  const lb = Math.max(1, Number(o.lb) || 2);
  const box = pickBox(cfg, lb);
  const shipment = await call("POST", "/shipments/", {
    address_from: fromAddress(cfg),
    address_to: { name: o.ship.name || o.name, street1: o.ship.line1, street2: o.ship.line2 || "", city: o.ship.city, state: o.ship.state, zip: o.ship.postal_code, country: o.ship.country || "US", phone: o.phone || "", email: o.email || "" },
    parcels: [{ length: String(box.length), width: String(box.width), height: String(box.height), distance_unit: "in", weight: String(lb), mass_unit: "lb" }],
    metadata: o.no, async: false
  });
  const fedex = (shipment.rates || []).filter(r => String(r.provider || "").toLowerCase().includes(String(L.carrier || "fedex").toLowerCase()));
  if (!fedex.length) throw Object.assign(new Error("no_fedex_rate"), { code: "no_fedex_rate", detail: shipment.messages });
  const pref = L.preferServices || [];
  const byPrice = (a, b) => Number(a.amount) - Number(b.amount);
  let rate;
  if (o.service) {                                   // customer paid for a faster service: buy exactly that one
    rate = fedex.filter(r => r.servicelevel?.token === o.service).sort(byPrice)[0];
    if (!rate) throw Object.assign(new Error("no_service_rate"), { code: "no_service_rate", detail: shipment.messages });
  } else rate = fedex.filter(r => pref.includes(r.servicelevel?.token)).sort(byPrice)[0] || fedex.sort(byPrice)[0];
  const tx = await call("POST", "/transactions/", { rate: rate.object_id, label_file_type: L.labelFormat || "PNG", metadata: o.no, async: false });
  if (tx.status !== "SUCCESS" || !tx.tracking_number) throw Object.assign(new Error("label_failed"), { code: "label_failed", detail: tx.messages });
  return { tracking: String(tx.tracking_number), labelUrl: tx.label_url, txId: tx.object_id, service: rate.servicelevel?.name || "FedEx", cost: Number(rate.amount) };
}
/* Fresh label link for reprinting. */
export async function labelUrl(txId) {
  const tx = await call("GET", `/transactions/${encodeURIComponent(txId)}`);
  return tx.label_url;
}
