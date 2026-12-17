/* Juntu African Market — Stripe Checkout session (Dalal Technologies).
   The browser sends only product ids, quantities and the fulfillment choice. Every price, name,
   shipping rule and shipping fee is re-read here from data.js and config.js, so a customer cannot
   change what they pay. The Stripe secret key lives only in the Netlify environment variable
   STRIPE_SECRET_KEY (use the sandbox key sk_test_… while testing, the live key at launch). */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { readAvailability } from "../lib/avail.mjs";
import { newOrderNo, putOrder } from "../lib/orders.mjs";
import { expressRates } from "../lib/shippo.mjs";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function loadSiteFile(name) {
  const here = (() => { try { return dirname(fileURLToPath(import.meta.url)); } catch { return process.cwd(); } })();
  const tries = [resolve(process.cwd(), name), resolve(here, name), resolve(here, "..", "..", name), resolve(here, "..", "..", "..", name), resolve("/var/task", name)];
  for (const p of tries) if (existsSync(p)) return readFileSync(p, "utf8");
  throw new Error("missing " + name);
}
let SITE;
function site() {
  if (SITE) return SITE;
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(loadSiteFile("config.js"), sandbox);
  vm.runInContext(loadSiteFile("data.js"), sandbox);
  vm.runInContext(loadSiteFile("catalog.js"), sandbox); // live products added through tools/catalog.py
  const products = new Map((sandbox.window.JUNTU_PRODUCTS || []).map(p => [p.id, p]));
  SITE = { cfg: sandbox.window.JUNTU_CONFIG || {}, products, quote: sandbox.window.JUNTU_SHIP_QUOTE };
  return SITE;
}

const cents = n => Math.round(Number(n) * 100);
const imgPath = p => p.src === "list" ? `assets/products/list/${p.file}` : p.src === "cat" ? `assets/products/${p.dir}/${p.img}-900.webp` : `assets/products/${p.img}-900.webp`;

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const key = process.env.STRIPE_SECRET_KEY || "";
  if (!/^(sk|rk)_(test|live)_/.test(key)) return json(503, { error: "not_configured" });

  let body;
  try { body = await req.json(); } catch { return json(400, { error: "bad_request" }); }
  const { cfg, products, quote } = site();
  if (cfg.payments?.stripe !== true) return json(503, { error: "not_configured" });

  const mode = body?.mode === "ship" ? "ship" : "pickup";
  const items = Array.isArray(body?.items) ? body.items : [];
  if (!items.length || items.length > 80) return json(400, { error: "empty_cart" });

  const lines = [];
  let subtotal = 0;
  const avail = (await readAvailability()) || {}; // owner's stock settings; unavailable storage never blocks a sale
  for (const it of items) {
    const p = products.get(String(it?.id || ""));
    const q = Math.floor(Number(it?.qty));
    if (!p || !(q >= 1 && q <= 99) || !(p.price > 0) || p.stock === 0) return json(400, { error: "invalid_item", id: it?.id });
    if (mode === "ship" && !p.ship) return json(400, { error: "pickup_only_item", id: p.id });
    if (avail[p.id]?.status === "out") return json(400, { error: "sold_out", id: p.id });
    lines.push({ p, q });
    subtotal += cents(p.price) * q;
  }

  const origin = (cfg.siteUrl || new URL(req.url).origin).replace(/\/$/, "");
  const f = new URLSearchParams();
  f.set("mode", "payment");
  const orderNo = newOrderNo();
  f.set("success_url", `${origin}/#order-success?no=${orderNo}&session_id={CHECKOUT_SESSION_ID}`);
  f.set("client_reference_id", orderNo);
  f.set("metadata[order_no]", orderNo);
  f.set("payment_intent_data[metadata][order_no]", orderNo);
  f.set("cancel_url", `${origin}/#checkout`);
  f.set("phone_number_collection[enabled]", "true");
  f.set("billing_address_collection", "auto");
  const email = String(body?.email || "").trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length < 200) f.set("customer_email", email);

  lines.forEach(({ p, q }, i) => {
    f.set(`line_items[${i}][quantity]`, String(q));
    f.set(`line_items[${i}][price_data][currency]`, "usd");
    f.set(`line_items[${i}][price_data][unit_amount]`, String(cents(p.price)));
    f.set(`line_items[${i}][price_data][product_data][name]`, (p.size ? `${p.name} (${p.size})` : p.name).slice(0, 250));
    f.set(`line_items[${i}][price_data][product_data][metadata][product_id]`, p.id);
    if (/^https:/.test(origin)) f.set(`line_items[${i}][price_data][product_data][images][0]`, encodeURI(`${origin}/${imgPath(p)}`));
  });

  const name = `${String(body?.first || "").trim()} ${String(body?.last || "").trim()}`.trim().slice(0, 120);
  f.set("metadata[fulfillment]", mode === "ship" ? "Ship to customer" : "Store pickup (Memphis)");
  if (name) f.set("metadata[customer_name]", name);
  const phone = String(body?.phone || "").replace(/[^\d+()\-\s]/g, "").slice(0, 30);
  if (phone) f.set("metadata[customer_phone]", phone);
  f.set("payment_intent_data[description]", `Juntu Market order ${orderNo} · ${mode === "ship" ? "Shipping" : "Store pickup"}`);
  if (cfg.payments?.statementDescriptorSuffix) f.set("payment_intent_data[statement_descriptor_suffix]", String(cfg.payments.statementDescriptorSuffix).slice(0, 22));

  let shipLb = null, service = null;
  if (mode === "ship") {
    if (cfg.shipping?.enabled === false) return json(400, { error: "shipping_disabled" });
    let rates = (cfg.shipping?.rates || []).filter(r => r && r.name && Number(r.amount) >= 0);
    if (cfg.shipping?.flat) {
      // FedEx flat price from the cart's weight and the ZIP code (same function the website shows)
      const lb = lines.reduce((a, l) => a + l.q * (Number(l.p.wt) || 1), 0);
      const zip = String(body?.zip || "").trim();
      const q = typeof quote === "function" ? quote(zip, lb) : { ok: false, reason: "not_configured" };
      if (!q.ok) return json(400, { error: "ship_quote", reason: q.reason });
      shipLb = q.lb;
      rates = [{ id: "fedex", name: `${q.name || "FedEx shipping"} (ZIP ${zip})`, amount: q.amount, minDays: q.minDays, maxDays: q.maxDays }];
      const want = String(body?.rate || "");
      if (want && want !== "fedex" && want !== "ground") {
        // A faster FedEx service: re-priced here from the owner's FedEx account (never from the browser)
        let opts = [];
        try { opts = await expressRates(cfg, zip, q.lb); } catch (e) { console.error("express_quote_failed", zip, e.message); }
        const x = opts.find(o => o.id === want);
        if (!x) return json(400, { error: "ship_service_unavailable" });
        rates = [{ id: x.id, name: `${x.name} (ZIP ${zip})`, amount: x.amount, minDays: x.days, maxDays: x.days }];
        service = { id: x.id, name: x.name };
        f.set("metadata[ship_service]", x.name);
      }
      f.set("metadata[ship_zip]", zip);
      f.set("metadata[ship_weight_lb]", String(q.lb));
      f.set("custom_text[shipping_address][message]", `Shipping was priced for ZIP ${zip}. Please use a delivery address in that ZIP code.`);
    }
    if (!rates.length) return json(400, { error: "shipping_not_configured" });
    const chosen = String(body?.rate || "");
    rates.sort((a, b) => (b.id === chosen) - (a.id === chosen));
    f.set("shipping_address_collection[allowed_countries][0]", "US");
    rates.slice(0, 5).forEach((r, i) => {
      const free = r.freeOver != null && subtotal >= cents(r.freeOver);
      const k = `shipping_options[${i}][shipping_rate_data]`;
      f.set(`${k}[type]`, "fixed_amount");
      f.set(`${k}[display_name]`, free ? `${r.name} (free over $${r.freeOver})` : r.name);
      f.set(`${k}[fixed_amount][amount]`, String(free ? 0 : cents(r.amount)));
      f.set(`${k}[fixed_amount][currency]`, "usd");
      if (r.minDays) { f.set(`${k}[delivery_estimate][minimum][unit]`, "business_day"); f.set(`${k}[delivery_estimate][minimum][value]`, String(r.minDays)); }
      if (r.maxDays) { f.set(`${k}[delivery_estimate][maximum][unit]`, "business_day"); f.set(`${k}[delivery_estimate][maximum][value]`, String(r.maxDays)); }
    });
  } else {
    f.set("custom_text[submit][message]", "Store pickup at Juntu African Market, 3826 E Shelby Dr, Memphis. We'll text you when your order is ready.");
  }

  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/x-www-form-urlencoded", "stripe-version": "2024-06-20" },
    body: f.toString()
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok || !out.url) {
    console.error("stripe_error", r.status, out?.error?.code, out?.error?.message);
    return json(502, { error: "stripe_error" });
  }
  // Tracking record (status starts "pending" and becomes "received" once Stripe shows it paid).
  try {
    await putOrder({ no: orderNo, email: (email || "").toLowerCase(), mode, zip: String(body?.zip || ""), session: out.id,
      created: new Date().toISOString(), status: "pending", tracking: "", name, phone, lb: shipLb,
      ...(service ? { service: service.id, serviceName: service.name } : {}), history: [{ s: "pending", at: new Date().toISOString() }] });
  } catch (e) { console.error("order_record_failed", orderNo, String(e)); }
  return json(200, { url: out.url, no: orderNo, test: key.includes("_test_") });
};

export const config = { path: "/api/checkout" };
