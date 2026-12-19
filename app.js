/* Juntu African Market — storefront (Dalal Technologies).
   Cart state lives in the browser (localStorage). Payment runs on Stripe Checkout in the owner's
   own Stripe account: /api/checkout (netlify/functions/create-checkout.mjs) re-prices the cart
   server-side. If Stripe isn't configured yet, checkout falls back to the simulated demo order. */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Only products with a confirmed price are shown (Dec 10 2026: nothing unfinished on the shop).
const CATS = window.JUNTU_CATS, ALL = (window.JUNTU_PRODUCTS || []).filter(p => p.price > 0 || p.call);
const CFG = window.JUNTU_CONFIG || { demo: true, store: {}, shipping: { enabled: true } };
/* Search engine setup (seo.js): real page addresses, titles, descriptions and structured data. */
const SEO = window.JUNTU_SEO;
window.JUNTU_INDEXABLE = !!document.querySelector('meta[name="juntu-launch"]');
const L$ = h => SEO.fixLinks(h);
const DEMO = !!CFG.demo;
const C = CFG.store;
const STORE = {
  addr: C.street, city: `${C.city}, ${C.regionCode} ${C.zip}`.trim(), cityLong: `${C.city}, ${C.region}`,
  tel1: C.phone, tel1d: C.phoneDisplay, tel2: C.phone2, tel2d: C.phone2Display,
  wa: C.whatsappConfirmed ? C.whatsapp : "", hours: C.hours || "",
  map: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(`${C.street}, ${C.city}, ${C.regionCode} ${C.zip}`)
};
const SHIP_ON = CFG.shipping?.enabled !== false;

/* ---------- Google Analytics 4 (e-commerce) ----------
   Off until config.analytics.ga4 holds the Measurement ID (G-XXXXXXX). Item ids are the store SKUs, the same
   ids sent to Google Merchant Center, so ads and free listings line up with sales. */
const GA = (CFG.analytics && CFG.analytics.ga4) || "";
if (GA) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  gtag("js", new Date()); gtag("config", GA, { send_page_view: false });
  const gs = document.createElement("script"); gs.async = true; gs.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA); document.head.appendChild(gs);
}
const track = (() => {
  const ev = (n, p) => { if (GA && window.gtag) window.gtag("event", n, p); };
  const gi = (p, q = 1, i) => ({ item_id: p.sku || p.id, item_name: p.name, ...(p.brand ? { item_brand: p.brand } : {}), item_category: catName(p.cats[0]), ...(p.size ? { item_variant: p.size } : {}), price: p.price, quantity: q, ...(i != null ? { index: i } : {}) });
  const cartItems = () => lines().map(l => gi(l.p, l.qty));
  const list = (id, name, L) => ev("view_item_list", { item_list_id: id, item_list_name: name, items: L.slice(0, 24).map((p, i) => gi(p, 1, i)) });
  return {
    gi, cartItems,
    page(r) {
      ev("page_view", { page_location: location.href, page_title: document.title });
      if (r === "shop") list("all", "All products", P);
      else if (r === "senegalese") list("senegalese", "Senegalese groceries", P.filter(SEO.isSenegalese));
      else if (r === "juntu-collection") list("juntu", catName("juntu"), inCat("juntu"));
      else if (r.startsWith("shop-")) list(r.slice(5), catName(r.slice(5)), inCat(r.slice(5)));
      else if (r === "search" && Q) { ev("search", { search_term: Q }); list("search", "Search results", search(Q)); }
      else if (r === "cart") this.cart();
      else if (r === "checkout") ev("begin_checkout", { currency: "USD", value: subtotal(), items: cartItems() });
      else if (r.startsWith("order-success")) this.purchase();
    },
    item: p => ev("view_item", { currency: "USD", value: p.price, items: [gi(p)] }),
    qty(p, d) { if (p && d) ev(d > 0 ? "add_to_cart" : "remove_from_cart", { currency: "USD", value: Math.round(p.price * Math.abs(d) * 100) / 100, items: [gi(p, Math.abs(d))] }); },
    cart: () => ev("view_cart", { currency: "USD", value: subtotal(), items: cartItems() }),
    /* Called just before the shopper leaves for Stripe: the purchase is reported on return, once. */
    checkout(no) {
      ev("add_shipping_info", { currency: "USD", value: subtotal(), shipping_tier: S.mode === "ship" ? (((rates() || []).find(x => x.id === S.rate) || (rates() || [])[0] || {}).name || "FedEx") : "Store pickup", items: cartItems() });
      ev("add_payment_info", { currency: "USD", value: subtotal(), payment_type: "Card (Stripe)", items: cartItems() });
      if (no) { S.pend = { no, value: Math.round(subtotal() * 100) / 100, shipping: S.mode === "ship" ? (shipCost() || 0) : 0, items: cartItems() }; save(); }
    },
    purchase() {
      const no = (hashParams().get("no") || "").toUpperCase();
      if (!S.pend || S.pend.no !== no) return;
      ev("purchase", { transaction_id: no, currency: "USD", value: S.pend.value, shipping: S.pend.shipping, items: S.pend.items });
      S.pend = null; save();
    }
  };
})();
let payOff = false;                                   // set when the server reports Stripe isn't configured yet
const STRIPE = () => CFG.payments?.stripe === true && !payOff;
const FLAT = (CFG.shipping?.rates || []).filter(r => r && r.name && r.amount >= 0);
const PHOTOS = [
  { src: "assets/store/juntu-exterior-1122.webp", sm: "assets/store/juntu-exterior-480.webp", md: "assets/store/juntu-exterior-800.webp", cap: "Our Memphis Storefront",
    alt: "Juntu African Market storefront at 3826 E Shelby Drive, Memphis: the Juntu African Market sign with the Juntu Market LLC logo and phone number 901-691-2274 above the entrance, building number 3826, and window posters for halal meat, fresh vegetables and African and Caribbean groceries, set in a red brick wall" },
  { src: "assets/store/juntu-interior-1122.webp", sm: "assets/store/juntu-interior-480.webp", md: "assets/store/juntu-interior-800.webp", cap: "Explore Our Market Inside",
    alt: "Inside Juntu African Market: a long aisle with fully stocked shelves of rice sacks, grains, flours, beans, spreads, cooking oils and packaged African and Caribbean groceries on both sides of a checkered floor" },
  { src: "assets/store/juntu-aisle-drinks-1122.webp", sm: "assets/store/juntu-aisle-drinks-480.webp", md: "assets/store/juntu-aisle-drinks-800.webp", cap: "Drinks, vinegar & seasonings",
    alt: "A Juntu African Market aisle: Sunquick fruit concentrates on the top shelf, Maggi and Adja seasoning boxes, rows of Adja vinegar bottles with red caps, Knorr bouillon jars and bags of dried goods" },
  { src: "assets/store/juntu-aisle-pantry-1122.webp", sm: "assets/store/juntu-aisle-pantry-480.webp", md: "assets/store/juntu-aisle-pantry-800.webp", cap: "Milk, canned fish & fufu",
    alt: "A Juntu African Market aisle: Peak evaporated and powdered milk, Nido, canned sardines and mackerel, Tropiway plantain and cocoyam fufu boxes, attiéké and gallons of red palm oil" },
  { src: "assets/store/juntu-aisle-spreads-1122.webp", sm: "assets/store/juntu-aisle-spreads-480.webp", md: "assets/store/juntu-aisle-spreads-800.webp", cap: "Peanut butter, coffee & dates",
    alt: "A Juntu African Market aisle: tubs of house peanut butter on the top shelf, Café Touba coffee bags, green candy packs, 3 Lions aroma boxes, Jadida mayonnaise buckets, vanilla and Medjool dates" },
  { src: "assets/store/juntu-aisle-rice-1122.webp", sm: "assets/store/juntu-aisle-rice-480.webp", md: "assets/store/juntu-aisle-rice-800.webp", cap: "Rice, onions & kitchenware",
    alt: "A corner of Juntu African Market: stacked sacks of broken and jasmine rice, baskets of onions, cases of Peak milk and drinks, scrubbing nets on a pegboard and shelves of rice bags and wooden steamers" }
];
const AISLES = [2, 4, 3, 5];                             // aisle photos shown beside the store video
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => n == null ? "No price yet" : "$" + (Math.round(n * 100) / 100).toFixed(2);
/* Price shown on a product. "call" products (e.g. fresh fish) have no online price: the customer phones the store. */
const pmoney = p => p.call ? "Call for price" : money(p.price);
const pcls = p => p.price > 0 ? "" : p.call ? " call" : " nop";
/* Availability comes from the owner dashboard (/api/availability): "in" Available, "ask" Subject to availability
   (default until the owner confirms), "out" Sold out. Stock numbers are never shown to customers. */
const soldOut = p => p && p.price > 0 && (p.stock === 0 || p.avail === "out");
const priced = p => p && p.price > 0 && !soldOut(p);
const availTag = p => !(p.price > 0) ? "" : soldOut(p) ? `<span class="av out">Sold out</span>` : p.avail === "in" ? `<span class="av in">Available</span>` : "";  // Dec 15 2026: "Subject to availability" only on the product page and at checkout

/* ---------- icons ---------- */
const I = {
  truck: '<path d="M2 6h11v10H2zM13 9h4.5l3.5 3.5V16h-8z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  store: '<path d="M3 9.5 4.5 4h15L21 9.5M3 9.5h18M3 9.5c0 1.4 1.1 2.5 2.5 2.5S8 10.9 8 9.5c0 1.4 1.1 2.5 2.5 2.5S13 10.9 13 9.5c0 1.4 1.1 2.5 2.5 2.5S18 10.9 18 9.5M5 12v8h14v-8M10 20v-5h4v5"/>',
  leaf: '<path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15"/><path d="M5 19 13 11"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  phone: '<path d="M5 3.5h3.5l1.7 4.3-2.3 1.4a11 11 0 0 0 5 5l1.4-2.3 4.3 1.7V17a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 5.5a2 2 0 0 1 2-2z"/>',
  vol: '<path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  chat: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8.4 19.4z"/><path d="M9 10h.01M12 10h.01M15 10h.01"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  bag: '<path d="M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8"/>',
  zoom: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4M11 8.5v5M8.5 11h5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>'
};
const ic = (n, s = 22, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

/* ---------- state ---------- */
const KEY = "juntu-demo-v1";
const S = { cart: [], mode: "pickup", zip: "", rate: "ground", recent: [], orders: [], track: [], nl: false };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
let Q = "";            // current search query
let F = { brands: [], min: "", max: "", sort: "featured" };
let co = { step: 1, d: {} };

/* ---------- catalog visibility ---------- */
/* src "juntu": assets/products/<img>-<size>.webp · src "cat" (catalog.js, added via tools/catalog.py): assets/products/<dir>/<img>-<size>.webp · src "list": asset pack */
/* IMGV: bump when product images are re-processed in place (assets are cached for 7 days) */
const IMGV = "?w=20261211f";
const ipath = (p, w) => (p.src === "cat" ? `assets/products/${p.dir}/${p.img}-${w}.webp` : `assets/products/${p.img}-${w}.webp`) + IMGV;
const imgS = p => p.src === "list" ? `assets/products/list/${p.file}${IMGV}` : ipath(p, 480);
const imgL = p => p.src === "list" ? `assets/products/list/${p.file}${IMGV}` : ipath(p, 900);
/* Juntu label artwork (original files supplied by the owner, 1254 px): assets/labels/juntu-label-<lbl>-<480|900|1254>.webp */
const lblPath = (l, w) => `assets/labels/juntu-label-${l}-${w}.webp${IMGV}`;
const pdpViews = p => {
  /* Photo views under the main picture: the main photo, an optional "Inside" photo (p.inside = file base
     name in assets/products, 480 + 900 sizes) and the Juntu label artwork. Shown when there are 2 or more. */
  const b = (src, z, th, t, on) => `<button type="button"${on ? ' class="on"' : ""} data-act="pview" data-src="${src}" data-z="${z}" aria-pressed="${on}"><img src="${th}" alt="" width="72" height="72"${on ? "" : ' loading="lazy"'}><span>${t}</span></button>`;
  const v = [b(imgL(p), p.hi ? ipath(p, 1600) : "", imgS(p), p.lblMain ? "Label" : "Package", true)];
  if (p.real) { const f = w => `assets/products/${p.real}-${w}.webp${IMGV}`; v.push(b(f(900), f(1600), f(480), "Real photo", false)); }
  if (p.inside) { const f = w => `assets/products/${p.inside}-${w}.webp${IMGV}`; v.push(b(f(900), f(900), f(480), "Inside", false)); }
  if (p.lbl && !p.lblMain) v.push(b(lblPath(p.lbl, 900), lblPath(p.lbl, 1254), lblPath(p.lbl, 480), "Label", false));
  return v.length < 2 ? "" : `<div class="pviews" role="group" aria-label="Product photos">${v.join("")}</div>`;
};
const okList = new Set();
let P = [];
const rebuild = () => { P = ALL.slice(); };
rebuild();
const byId = id => P.find(p => p.id === id);
const catName = id => (CATS.find(c => c.id === id) || {}).name || "";
const inCat = (c) => P.filter(p => p.cats.includes(c));
const liveCats = () => CATS.filter(c => inCat(c.id).length);

const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const STOP = new Set(["de", "the", "and", "of", "ou", "a", "for", "du", "la", "le"]);
ALL.forEach(p => {
  const txt = [p.name, p.brand, p.size, ...(p.tags || []), ...p.cats.map(catName)].join(" ");
  p._text = norm(txt);
  p._tok = [...new Set(p._text.split(" ").filter(Boolean))];
});
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const m = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = m[0]; m[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = m[j];
      m[j] = Math.min(m[j] + 1, m[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return m[b.length];
}
function search(q) {
  const nq = norm(q);
  const qt = nq.split(" ").filter(t => t && !STOP.has(t));
  if (!qt.length) return [];
  return P.map(p => {
    let score = p._text.includes(nq) ? 5 : 0;
    for (const t of qt) {
      let best = 0;
      for (const w of p._tok) {
        if (w === t) best = Math.max(best, 4);
        else if (t.length >= 2 && w.startsWith(t)) best = Math.max(best, 3);
        else if (t.length >= 4 && w.includes(t)) best = Math.max(best, 2);
        else if (t.length >= 4 && lev(w, t) <= (t.length >= 7 ? 2 : 1)) best = Math.max(best, 1.5);
      }
      if (!best) return null;
      score += best;
    }
    if (p.src === "juntu") score += .2;
    return { p, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).map(x => x.p);
}

/* ---------- cart ---------- */
const qty = id => (S.cart.find(l => l.id === id) || {}).qty || 0;
const lines = () => S.cart.map(l => ({ ...l, p: byId(l.id) })).filter(l => priced(l.p));
const count = () => lines().reduce((a, l) => a + l.qty, 0);
const subtotal = () => lines().reduce((a, l) => a + l.qty * l.p.price, 0);
const weight = () => lines().reduce((a, l) => a + l.qty * (l.p.wt || 1), 0);
if (!SHIP_ON) S.mode = "pickup";
const conflicts = () => S.mode === "ship" ? lines().filter(l => !l.p.ship) : [];
function setQty(id, n) {
  const i = S.cart.findIndex(l => l.id === id), before = i > -1 ? S.cart[i].qty : 0;
  track.qty(byId(id), Math.max(0, Math.min(n, 99)) - before);
  if (n <= 0) { if (i > -1) S.cart.splice(i, 1); }
  else if (i > -1) S.cart[i].qty = Math.min(n, 99);
  else S.cart.push({ id, qty: Math.min(n, 99) });
  save(); refresh(id);
}
function add(id, n = 1, quiet) {
  const p = byId(id); if (!priced(p)) { if (p) toast(soldOut(p) ? "Sold out for now. Call us to check when it is back." : (p.call ? "Call the store to order this item." : "Price coming soon. Call us to order this item.")); return; }
  setQty(id, qty(id) + n);
  if (S.mode === "ship" && !p.ship) { pickupOnlyNotice(p); return; }
  if (!quiet) { toast(`Added ${p.name} · ${count()} in cart`, "View cart", openCart); bump(); }
}
function bump() { $$(".cnt").forEach(b => { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }); }
function pickupOnlyNotice(p) {
  modal(`<h2 id="mtitle">${esc(p.name)} is pickup-only</h2>
  <p>${esc(CFG.shipping?.pickupOnlyNote || "Some items can only be collected from our Memphis store.")}</p>
  <p>Your cart is set to <b>shipping</b>. Choose how you’d like to continue:</p>
  <div class="btns"><button class="btn" data-act="set-mode" data-m="pickup">Switch to store pickup</button>
  <button class="btn ghost" data-act="rm" data-id="${p.id}">Remove this item</button></div>`);
}

/* shipping estimate — ILLUSTRATIVE ONLY, not a carrier quote */
function zone(zip) {
  if (!/^\d{5}$/.test(zip) || zip === "00000") return 0;
  const p = +zip.slice(0, 3);
  if (p >= 995 || (p >= 967 && p <= 969)) return 8;
  if (p >= 370 && p <= 385) return 2;
  return { 3: 3, 2: 4, 4: 4, 7: 4, 1: 5, 5: 5, 6: 5, 0: 6, 8: 6, 9: 7 }[zip[0]] || 0;
}
/* FedEx flat shipping (config.shipping.flat) — the same quote the checkout function charges */
const shipQuote = () => (CFG.shipping?.flat && window.JUNTU_SHIP_QUOTE) ? window.JUNTU_SHIP_QUOTE(S.zip, weight()) : null;
const SHIP_WHY = { bad_zip: "Enter your delivery ZIP code to see the shipping price.",
  area: "Online shipping isn’t available to Alaska, Hawaii, Puerto Rico or military addresses yet. Please call us to arrange it.",
  heavy: "This order is over 30 lb, so it ships in more than one box. Call us for a shipping price, or choose store pickup." };
/* Faster FedEx services (config.shipping.express), priced live for the ZIP by /api/ship-rates. Ground stays flat. */
let LIVE = { key: "", list: [], busy: false };
const EXPRESS = () => STRIPE() && !!CFG.shipping?.flat && CFG.shipping?.express?.enabled === true;
const liveKey = () => `${S.zip}|${S.cart.map(l => l.id + ":" + l.qty).join(",")}`;
function loadLive() {
  if (!EXPRESS() || S.mode !== "ship") return;
  const q = shipQuote(); if (!q || !q.ok) return;
  const key = liveKey(); if (LIVE.key === key) return;
  LIVE = { key, list: [], busy: true };
  fetch("/api/ship-rates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ zip: S.zip, items: S.cart.map(l => ({ id: l.id, qty: l.qty })) }) })
    .then(r => r.json()).catch(() => ({}))
    .then(j => {
      if (LIVE.key !== key) return;
      LIVE = { key, list: Array.isArray(j?.options) ? j.options : [], busy: false };
      if ($("#drawer").classList.contains("on")) renderDrawer();
      if (["cart", "checkout"].includes(route)) { if (route === "checkout" && typeof syncForm === "function") syncForm(); const y = scrollY; render(); scrollTo(0, y); }
    });
}
const days = d => d ? `Estimated ${d} business day${d > 1 ? "s" : ""} (FedEx estimate)` : "";
function rates() {
  if (STRIPE() && CFG.shipping?.flat) {
    if (!count()) return null;
    const q = shipQuote(); if (!q || !q.ok) return null;
    const out = [{ id: "fedex", name: q.name || "FedEx Ground", eta: `Estimated ${q.minDays}–${q.maxDays} business days · about ${q.lb} lb`, cost: q.amount }];
    if (EXPRESS() && LIVE.key === liveKey()) LIVE.list.forEach(x => out.push({ id: x.id, name: x.name, eta: days(x.days), cost: x.amount }));
    return out;
  }
  if (STRIPE()) {
    if (!FLAT.length || !count()) return null;
    return FLAT.map(r => ({ id: r.id || r.name, name: r.name, eta: r.minDays && r.maxDays ? `Estimated ${r.minDays}–${r.maxDays} business days` : "",
      cost: r.freeOver != null && subtotal() >= r.freeOver ? 0 : r.amount }));
  }
  const z = zone(S.zip); if (!z || !count()) return null;
  const lb = Math.max(1, Math.ceil(weight() + 1));
  const g = 9.5 + z * 1.35 + lb * (0.55 + z * 0.12);
  return [
    { id: "ground", name: "Standard ground", eta: "Estimated 2–6 business days", cost: g },
    { id: "express", name: "Express", eta: "Estimated 1–2 business days", cost: g * 2.3 + 8 }
  ];
}
const shipCost = () => { if (S.mode !== "ship") return 0; const r = rates(); if (!r) return null; return (r.find(x => x.id === S.rate) || r[0]).cost; };

/* ---------- small UI ---------- */
let toastT;
function toast(msg, act, fn) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button type="button">${esc(act)}</button>` : ""}`;
  if (act) t.querySelector("button").onclick = () => { t.classList.remove("on"); fn(); };
  t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3200);
}
let lastFocus;
function modal(html, cls = "") {
  lastFocus = document.activeElement;
  $("#mbox").className = "box " + cls;
  $("#mbox").innerHTML = L$(`<button class="ibtn x" type="button" data-act="close" aria-label="Close">${ic("x")}</button>` + html);
  $("#modal").classList.add("on"); $("#scrim").classList.add("on");
  setTimeout(() => ($("#mbox .btn, #mbox input, #mbox button") || {}).focus?.(), 30);
}
function closeAll() {
  lbClose(true);
  $("#modal").classList.remove("on"); $("#drawer").classList.remove("on");
  $("#drawer").setAttribute("aria-hidden", "true"); $("#scrim").classList.remove("on");
  $("#mega").classList.remove("on"); $(".filters")?.classList.remove("on");
  lastFocus?.focus?.();
}
function openCart() {
  lastFocus = document.activeElement;
  $("#toast").classList.remove("on"); renderDrawer(); track.cart(); $("#drawer").classList.add("on"); $("#drawer").setAttribute("aria-hidden", "false"); $("#scrim").classList.add("on");
  setTimeout(() => $("#drawer .ibtn").focus(), 30);
}

/* ---------- shared fragments ---------- */
const chip = p => p.ship ? `<span class="fx">${ic("truck", 14, 2)}Ships · Pickup</span>` : `<span class="fx pk">${ic("store", 14, 2)}Pickup only</span>`;
function addCtl(p, sm) {
  if (soldOut(p)) return `<span class="btn soon" aria-disabled="true">Sold out</span>`;
  if (!priced(p)) return `<a class="btn soon" href="tel:${STORE.tel1}">${ic("phone", 16, 2)} Call to order</a>`;
  const q = qty(p.id);
  if (!q) return `<button class="btn" type="button" data-act="add" data-id="${p.id}" aria-label="Add ${esc(p.name)} to cart">${ic("bag", 16, 2)} Add</button>`;
  return `<div class="step${sm ? " sm" : ""}" role="group" aria-label="Quantity of ${esc(p.name)} in cart"><button type="button" data-act="dec" data-id="${p.id}" aria-label="Decrease quantity">−</button><output aria-live="polite">${q}<span class="sr"> in cart</span></output><button type="button" data-act="inc" data-id="${p.id}" aria-label="Increase quantity">+</button></div>`;
}
const alt = p => SEO.altText(p);
const card = p => `<article class="card">
  <a class="im" href="#p-${p.id}" tabindex="-1" aria-hidden="true"><img src="${imgS(p)}" alt="${esc(alt(p))}" width="480" height="480" loading="lazy"></a>
  ${p.src === "juntu" && p.brand === "Juntu" ? '<span class="tagj">Juntu</span>' : ""}
  <div class="bd"><span class="br">${esc(p.brand)}</span>
  <h3><a href="#p-${p.id}">${esc(p.name)}</a></h3>${p.size ? `<span class="sz">${esc(p.size)}</span>` : ""}${availTag(p)}
  <div class="row"><span class="price${pcls(p)}">${pmoney(p)}</span>${chip(p)}</div>
  <div class="add" data-add="${p.id}">${addCtl(p)}</div></div></article>`;
const hcard = p => `<article class="hc"><a class="im" href="#p-${p.id}" tabindex="-1" aria-hidden="true"><img src="${imgS(p)}" alt="${esc(alt(p))}" width="160" height="160" loading="lazy"></a>
  <div><span class="br">${esc(p.brand)}${p.size ? " · " + esc(p.size) : ""}</span><h3><a href="#p-${p.id}">${esc(p.name)}</a></h3>${availTag(p)}
  <div class="pr"><span class="price${pcls(p)}">${pmoney(p)}</span><div class="add" data-add="${p.id}" data-sm="1">${addCtl(p, 1)}</div></div></div></article>`;
const grid = (list, cls = "") => `<div class="grid ${cls}">${list.map(card).join("")}</div>`;
const sh = (title, sub, link) => `<div class="sh"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${link || ""}</div>`;
const waBtn = () => STORE.wa ? `<a class="btn ghost" href="${STORE.wa}" target="_blank" rel="noopener">${ic("chat", 18)} WhatsApp</a>` : "";
const storeBtns = () => `<div class="btns">
  <a class="btn" href="tel:${STORE.tel1}">${ic("phone", 18)} Call ${STORE.tel1d}</a>${waBtn()}
  <a class="btn ghost" href="${STORE.map}" target="_blank" rel="noopener">${ic("pin", 18)} Get directions</a></div>`;
const callLine = () => `call${STORE.wa ? " or WhatsApp" : ""} <a href="tel:${STORE.tel1}">${STORE.tel1d}</a>`;

function syncCount() {
  const n = count();
  $$(".cnt").forEach(b => { b.textContent = n > 99 ? "99+" : n; b.dataset.n = n; });
  $$("[data-act=open-cart]").forEach(b => b.setAttribute("aria-label", `Cart, ${n} item${n === 1 ? "" : "s"}`));
}
function refresh(id) {
  syncCount();
  $$(`[data-add="${id}"]`).forEach(el => { const p = byId(id); if (!p) return;
    el.innerHTML = el.dataset.pdp ? (qty(id) ? `${ic("check", 16, 2.4)} ${qty(id)} in your cart · <button class="link" type="button" data-act="open-cart">View cart</button>` : "") : addCtl(p, el.dataset.sm); });
  if ($("#drawer").classList.contains("on")) renderDrawer();
  if (route === "cart") render();
  if (route === "checkout") render();
}

/* ---------- header ---------- */
const DEPTS = [
  { name: "Juntu Signature", href: "#juntu-collection", img: "assets/products/juntu-baobab-powder-v2-cut.webp", pk: 1, cat: "juntu" },
  { name: "Rice, Grains & Flours", href: "#shop-rice-grains", img: "assets/dept/rice.webp", cat: "rice-grains" },
  { name: "Oils & Seasonings", href: "#shop-oils-seasonings", img: "assets/dept/spices.webp", cat: "oils-seasonings" },
  { name: "African Pantry", href: "#shop-pantry", img: "assets/dept/beans.webp", cat: "pantry" },
  { name: "Caribbean Favorites", href: "#shop-caribbean", img: "assets/dept/redbeans.webp", cat: "caribbean" },
  { name: "Beverages", href: "#shop-drinks", img: "assets/dept/hibiscus.webp", cat: "drinks" },
  { name: "Health & Wellness", href: "#shop-wellness", img: "assets/dept/wellness-cut.webp", pk: 1, cat: "wellness" },
  { name: "Kitchen & Home", href: "#shop-home", img: "assets/products/home/cast-aluminum-pot-with-lid-each-own19-480.webp", pk: 1, cat: "home" }
];
/* Only departments backed by real catalog products are shown — every tile opens a filtered collection. */
const deptLive = () => DEPTS.filter(d => inCat(d.cat).length);
const visitLinks = () => `<li><span>${STORE.addr}<br>${STORE.city}</span></li>
  <li><a href="tel:${STORE.tel1}">${STORE.tel1d}</a></li>
  <li><a href="${STORE.map}" target="_blank" rel="noopener">Get Directions</a></li>
  <li><a href="#visit">Our Memphis Market</a></li>`;
function renderHeader() {
  const f = $("#fulbtn");
  const pk = S.mode === "pickup";
  f.innerHTML = pk
    ? `${ic("store", 21)}<span><small>Store pickup</small><b>Memphis, TN</b></span><em aria-hidden="true">Pickup</em>`
    : `${ic("truck", 21)}<span><small>Shipping to</small><b>${S.zip ? "ZIP " + esc(S.zip) : "Add ZIP code"}</b></span><em aria-hidden="true">Ship</em>`;
  f.setAttribute("aria-label", pk ? "How you get your order: free store pickup in Memphis. Change" : "How you get your order: shipping" + (S.zip ? " to ZIP " + S.zip : "") + ". Change");
  const dl = deptLive();
  $("#navlinks").innerHTML = L$(dl.map(d => `<a href="${d.href}" data-r="${d.href.slice(1)}">${esc(d.name)}</a>`).join("") + `<a href="#shop-african" data-r="shop-african">African Favorites</a><a href="#visit" data-r="visit">Our Memphis Market</a>`);
  $("#megain").innerHTML = L$(`<div><h3>Departments</h3>${dl.slice(0, 4).map(d => `<a href="${d.href}"><img src="${d.img}" alt="" width="36" height="36" loading="lazy">${esc(d.name)}</a>`).join("")}</div>
   <div><h3>&nbsp;</h3>${dl.slice(4).map(d => `<a href="${d.href}"><img src="${d.img}" alt="" width="36" height="36" loading="lazy">${esc(d.name)}</a>`).join("")}<a href="#shop-african"><img src="assets/dept/millet.webp" alt="" width="36" height="36" loading="lazy">African Favorites</a></div>
   <div><h3>Our Memphis market</h3><a href="#visit">Visit the store<span>${STORE.addr}</span></a><a href="#pickup">Free store pickup<span>Order online, collect in Memphis</span></a></div>
   <div><h3>Help</h3><a href="#shop">Shop all ${P.length} products</a><a href="#shipping-info">Shipping &amp; pickup</a><a href="#track">Track your order</a><a href="#faq">FAQ</a><a href="#contact">Contact us</a></div>`);
  $("#fvisit").innerHTML = L$(visitLinks());
  syncCount();
  $$("#navlinks a").forEach(a => a.classList.toggle("cur", a.dataset.r === route));
  const bn = route === "cart" || route === "checkout" ? "cart" : route === "search" ? "search" : route.startsWith("shop") || route.startsWith("p-") || route === "juntu-collection" ? "shop" : route;
  $$(".bnav [data-b]").forEach(a => { const on = a.dataset.b === bn; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
}
const modeToggle = () => SHIP_ON ? `<div class="mode" role="group" aria-label="How you get your order"><button type="button" class="${S.mode === "pickup" ? "on" : ""}" data-act="set-mode" data-m="pickup" aria-pressed="${S.mode === "pickup"}">${ic("store", 17)} Store pickup</button><button type="button" class="${S.mode === "ship" ? "on" : ""}" data-act="set-mode" data-m="ship" aria-pressed="${S.mode === "ship"}">${ic("truck", 17)} Ship to me</button></div>` : "";
function fulfilModal() {
  modal(`<h2 id="mtitle">How would you like to get your order?</h2>
  ${modeToggle()}
  ${S.mode === "pickup"
    ? `<div class="addr">${ic("store")}<div>Juntu African Market<span>${STORE.addr}, ${STORE.city}</span><span>No shipping fee. We’ll let you know when your order is ready.</span></div></div>`
    : `<form class="zipf" data-form="zip"><label class="sr" for="mzip">Delivery ZIP code</label><input id="mzip" inputmode="numeric" maxlength="5" placeholder="Delivery ZIP code" value="${esc(S.zip)}"><button type="submit">Save</button></form><p class="err" id="mziperr" role="alert"></p><p class="note">Shipping is available on eligible shelf-stable groceries; delivery areas are confirmed at checkout. ${esc(CFG.shipping?.pickupOnlyNote || "")}</p>`}
  <button class="btn block" type="button" data-act="close" style="margin-top:14px">Continue shopping</button>`);
}

/* ---------- drawer ---------- */
function rateBlock(ctx) {
  if (S.mode !== "ship") return `<div class="addr" style="border:0;padding:6px 0">${ic("store")}<div>Pickup at ${STORE.addr}<span>Free · we’ll notify you when it’s ready</span></div></div>`;
  const r = rates();
  if (STRIPE() && CFG.shipping?.flat) {
    const q = shipQuote() || {};
    /* not a <form>: on the checkout page this sits inside the checkout form, and nested forms break the button */
    return `<div class="zipf" data-zipbox><label class="sr" for="z-${ctx}">Delivery ZIP code</label><input id="z-${ctx}" inputmode="numeric" autocomplete="postal-code" maxlength="5" placeholder="Delivery ZIP code" value="${esc(S.zip)}"><button type="button" data-act="zipgo">${S.zip ? "Update" : "Get price"}</button></div>
    <p class="err" role="alert" data-err="zip"></p>
    ${r ? (() => { setTimeout(loadLive); const sel = (r.find(x => x.id === S.rate) || r[0]).id;
      return `<div class="rates" role="radiogroup" aria-label="FedEx shipping options">${r.map(x => `<label><input type="radio" name="rate-${ctx}" value="${esc(x.id)}" data-act="rate" ${x.id === sel ? "checked" : ""}><span>${esc(x.name)}<br><small class="note">${x.eta}</small></span><span class="rp">${money(x.cost)}</span></label>`).join("")}</div>
      ${EXPRESS() && LIVE.busy && LIVE.key === liveKey() ? `<p class="note">Checking faster FedEx options…</p>` : ""}
      <p class="note">Ground is a flat price by weight and distance from Memphis.${r.length > 1 ? " Faster services are FedEx’s price for your ZIP code." : ""} Enter an address in this ZIP code on the secure payment page.</p>`; })()
      : `<p class="note">${SHIP_WHY[q.reason] || SHIP_WHY.bad_zip}</p>`}`;
  }
  if (STRIPE()) return r ? `<div class="rates" role="radiogroup" aria-label="Shipping options">${r.map(x => `<label><input type="radio" name="rate-${ctx}" value="${x.id}" data-act="rate" ${S.rate === x.id ? "checked" : ""}><span>${esc(x.name)}${x.eta ? `<br><small class="note">${x.eta}</small>` : ""}</span><span class="rp">${x.cost ? money(x.cost) : "Free"}</span></label>`).join("")}</div><p class="note">You’ll enter your delivery address on the secure payment page.</p>`
    : `<p class="note">${SHIP_CLOSED}</p>`;
  return `<form class="zipf" data-form="zip"><label class="sr" for="z-${ctx}">Delivery ZIP code</label><input id="z-${ctx}" inputmode="numeric" maxlength="5" placeholder="Delivery ZIP code" value="${esc(S.zip)}"><button type="submit">Estimate</button></form>
  <p class="err" role="alert" data-err="zip"></p>
  ${r ? `<div class="rates" role="radiogroup" aria-label="Shipping options">${r.map(x => `<label><input type="radio" name="rate-${ctx}" value="${x.id}" data-act="rate" ${S.rate === x.id ? "checked" : ""}><span>${x.name}<br><small class="note">${x.eta}</small></span><span class="rp">${money(x.cost)}</span></label>`).join("")}</div>
  <p class="note">${DEMO ? "Illustrative estimate for this preview — not a carrier quote. " : ""}Final shipping cost is calculated at checkout.</p>` : `<p class="note">Enter a ZIP code to preview shipping options.</p>`}`;
}
const SHIP_CLOSED = "Online shipping orders open soon. Choose store pickup, or call us to order for shipping.";
function conflictBlock() {
  const c = conflicts(); if (!c.length) return "";
  return `<div class="warn" role="alert"><b>Some items can’t be shipped</b>${c.map(l => esc(l.p.name)).join(", ")} ${c.length > 1 ? "are" : "is"} available for store pickup only.
  <div class="btns"><button class="btn" type="button" data-act="set-mode" data-m="pickup">Switch to pickup</button><button class="btn ghost" type="button" data-act="rm-conflicts">Remove pickup-only items</button></div></div>`;
}
const lineHtml = l => `<div class="li"><a href="#p-${l.p.id}" data-act="close-nav"><img src="${imgS(l.p)}" alt="${esc(l.p.name)}" width="72" height="72" loading="lazy"></a>
  <div><a class="n" href="#p-${l.p.id}" data-act="close-nav">${esc(l.p.name)}</a><div class="m">${esc(l.p.brand)}${l.p.size ? " · " + esc(l.p.size) : ""} · ${money(l.p.price)} each</div>
  ${!l.p.ship ? `<div style="margin-top:4px">${chip(l.p)}</div>` : ""}
  <div class="ctl"><div class="step sm" role="group" aria-label="Quantity"><button type="button" data-act="dec" data-id="${l.p.id}" aria-label="Decrease quantity of ${esc(l.p.name)}">−</button><output>${l.qty}</output><button type="button" data-act="inc" data-id="${l.p.id}" aria-label="Increase quantity of ${esc(l.p.name)}">+</button></div>
  <button class="rm" type="button" data-act="rm" data-id="${l.p.id}">Remove</button></div></div>
  <div class="t">${money(l.qty * l.p.price)}</div></div>`;
function totals() {
  const sc = shipCost(), st = subtotal();
  return `<div class="tot"><span>Subtotal (${count()} item${count() === 1 ? "" : "s"})</span><span>${money(st)}</span></div>
  <div class="tot"><span>${S.mode === "pickup" ? "Store pickup" : STRIPE() ? "Shipping" : "Shipping (estimate)"}</span><span>${S.mode === "pickup" ? "Free" : sc == null ? (STRIPE() ? "—" : "Enter ZIP") : sc ? money(sc) : "Free"}</span></div>
  ${STRIPE() ? "" : `<div class="tot"><span>Taxes</span><span>Calculated at checkout</span></div>`}
  <div class="tot big"><span>Estimated total</span><span>${money(st + (sc || 0))}</span></div>`;
}
function renderDrawer() {
  const L = lines();
  if (!L.length) {
    $("#dbody").innerHTML = L$(`<div class="empty" style="margin-top:20px">${ic("bag", 36)}<h3>Your cart is empty</h3><p>Start with our Juntu Signature Collection.</p><a class="btn" href="#juntu-collection" data-act="close-nav">Shop Juntu products</a></div>`);
    $("#dfoot").innerHTML = ""; return;
  }
  $("#dbody").innerHTML = L$(L.map(lineHtml).join(""));
  const blocked = conflicts().length || (S.mode === "ship" && shipCost() == null);
  $("#dfoot").innerHTML = L$(`${modeToggle()}
  ${rateBlock("d")}${conflictBlock()}${totals()}
  <a class="btn block" href="#checkout" data-act="close-nav" style="margin-top:12px" ${blocked ? 'aria-disabled="true" data-blocked="1"' : ""}>Checkout · ${money(subtotal() + (shipCost() || 0))}</a>
  <div style="display:flex;justify-content:space-between;margin-top:10px;font-size:14.5px"><a href="#cart" data-act="close-nav">View full cart</a><button class="link" type="button" data-act="close">Continue shopping</button></div>`);
}

/* ---------- pages ---------- */
const sig = () => inCat("juntu");
let featTab = "all";
/* Homepage curation: each product appears in only one homepage section (19 products, no repeats).
   Featured = everyday West African staples · Signature = Juntu label · African = more kitchen staples
   · Caribbean = island favorites · Pantry = cupboard basics. Tabs other than "Featured" are user-driven. */
const FEAT = ["tropiway-cocoyam-fufu", "tropiway-plantain-fufu", "honey-beans-oloyin", "exeter-corned-beef", "zwan-chicken-luncheon-loaf", "safi-sardines"];
const AFR = ["belma-sardines", "hot-safi-sardines", "indomie-onion-chicken"];
const PAN = ["peak-evaporated-milk", "zwan-chicken-beef-luncheon-loaf"];
const featList = () => (featTab === "all" ? FEAT.map(byId).filter(Boolean) : inCat(featTab)).slice(0, 6);
const featTabs = [["all", "Featured"], ["juntu", "Juntu"], ["rice-grains", "Grains & Flours"], ["pantry", "Pantry"], ["drinks", "Beverages"]];

/* Store photos: shown whole (never cropped) at their natural 1122×1402 ratio; tap/click opens full screen. */
const photo = (i, eager) => { const ph = PHOTOS[i]; return `<figure class="sphoto">
  <button type="button" class="sp-btn" data-act="lb-open" data-i="${i}" aria-label="View full screen: ${esc(ph.cap)}">
    <img src="${ph.md}" srcset="${ph.sm} 480w, ${ph.md} 800w, ${ph.src} 1122w" sizes="(max-width:760px) 46vw, (max-width:1180px) 30vw, 340px" alt="${esc(ph.alt)}" width="1122" height="1402" ${eager ? "" : 'loading="lazy"'} decoding="async">
    <span class="sp-zoom" aria-hidden="true">${ic("zoom", 16)}</span>
  </button><figcaption>${esc(ph.cap)}</figcaption></figure>`; };
function storeInfo(h) {
  const H = h || "h3";
  return `<div class="sinfo">
    <${H} class="sinfo-n">Juntu African Market</${H}>
    <p class="sinfo-a">${ic("pin", 20)}<span>${STORE.addr}<br>${STORE.cityLong}</span></p>
    <p class="sinfo-a">${ic("phone", 20)}<span>Phone: <a href="tel:${STORE.tel1}">${STORE.tel1d}</a></span></p>
    ${STORE.hours ? `<p class="sinfo-a">${ic("store", 20)}<span>${esc(STORE.hours)}</span></p>` : ""}
    <div class="btns sinfo-b">
      <a class="btn" href="${STORE.map}" target="_blank" rel="noopener">${ic("pin", 18)} Get Directions</a>
      <a class="btn ghost" href="tel:${STORE.tel1}">${ic("phone", 18)} Call Our Store</a>
      <a class="btn ghost" href="#shop">${ic("bag", 18)} Shop Online</a>${waBtn()}
    </div></div>`;
}
/* Store tour video (owner's own footage, edited by Pape Sene). Plays muted only while on screen. */
const tourSection = () => `<section class="tour" aria-labelledby="tvh"><div class="wrap tour-in">
    <div class="tour-ph">
      <video id="tourv" src="assets/video/juntu-store-tour-720.mp4" poster="assets/video/juntu-store-tour-poster.webp" width="720" height="1280" muted loop playsinline preload="metadata" disablepictureinpicture disableremoteplayback aria-label="Short video tour of Juntu African Market: fresh peppers and garden eggs, fish, pantry shelves, teas and milk"></video>
      <button type="button" class="tour-play" data-act="tour-play" aria-label="Play the store video" hidden><svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></button>
      <button type="button" class="tour-snd" data-act="tour-snd" aria-pressed="false">${ic("vol", 16)}<span>Sound on</span></button>
    </div>
    <div class="tour-copy">
      <span class="eyebrow">Inside the store</span>
      <h2 id="tvh" class="disp">Walk our aisles.</h2>
      <p>Fresh peppers and garden eggs, fish, fufu, teas, milk and the brands you grew up with. This is what is on our shelves at ${esc(STORE.addr)} right now.</p>
      <div class="ctas"><a class="btn lg" href="#shop">${ic("bag", 18, 2)} Shop the shelves</a><a class="btn ghost lg" href="${STORE.map}" target="_blank" rel="noopener">Get directions</a></div>
      <div class="tour-gal">${AISLES.map(i => photo(i)).join("")}</div>
    </div>
  </div></section>`;
let tourIO = null;
function tourPlay(v) {
  const btn = v.parentElement.querySelector(".tour-play");
  const pr = v.play();
  if (pr && pr.then) pr.then(() => { btn.hidden = true; }).catch(() => { btn.hidden = false; });
}
function tourInit() {
  const v = document.getElementById("tourv"); if (tourIO) { tourIO.disconnect(); tourIO = null; }
  if (!v) return;
  const btn = v.parentElement.querySelector(".tour-play");
  v.addEventListener("click", () => { if (v.paused) tourPlay(v); else { v.pause(); btn.hidden = false; } });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) { btn.hidden = false; return; }
  tourIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { if (btn.hidden) tourPlay(v); } else v.pause();
  }), { threshold: 0.35 });
  tourIO.observe(v);
}
function storeSection(h1) {
  const T = h1 ? "h1" : "h2";
  return `<section class="market" aria-labelledby="mkh"><div class="wrap">
    <div class="mk-head">
      <span class="eyebrow">${h1 ? `${STORE.addr}, ${STORE.city}` : STORE.addr}</span>
      <${T} id="mkh" class="disp">${h1 ? "Visit our store in Memphis." : "Come see the shelves."}</${T}>
      <p>Step inside Juntu African Market and discover authentic African and Caribbean groceries, traditional ingredients, familiar brands and our exclusive Juntu Signature Collection. Shop with us in Memphis or order online from wherever you call home.</p>
    </div>
    <div class="mk-body">
      <div class="mk-gal">${photo(0, h1)}${photo(1, h1)}</div>
      ${storeInfo(h1 ? "h2" : "h3")}
    </div>
  </div></section>`;
}
const trust = () => `<ul class="trust" aria-label="Why shop with Juntu">
  <li>${ic("store", 20)}<span><b>A real Memphis market</b>Visit us at ${STORE.addr}</span></li>
  <li>${ic("leaf", 20)}<span><b>Authentic groceries</b>African &amp; Caribbean staples</span></li>
  <li>${ic("check", 20)}<span><b>Our own Juntu label</b>Exclusive Signature products</span></li>
  <li>${ic("bag", 20)}<span><b>Free local pickup</b>Order online, collect in store</span></li>
  ${SHIP_ON ? `<li>${ic("truck", 20)}<span><b>Shipping available</b>FedEx from Memphis across the U.S.</span></li>` : ""}
  <li>${ic("phone", 20)}<span><b>Talk to the store</b><a href="tel:${STORE.tel1}">${STORE.tel1d}</a></span></li>
</ul>`;
const sigCard = p => `<article class="scard">
  <a class="sc-im" href="#p-${p.id}" tabindex="-1" aria-hidden="true"><img src="${imgS(p)}" alt="" width="480" height="480" loading="lazy"></a>
  <div class="sc-bd"><span class="sc-k">Juntu Signature${p.size ? " · " + esc(p.size) : ""}</span>
  <h3><a href="#p-${p.id}">${esc(p.name.replace(/^Juntu /, ""))}</a></h3>
  ${p.aka ? `<span class="sc-aka">${esc(p.aka)}</span>` : ""}
  <div class="sc-row"><span class="price${pcls(p)}">${pmoney(p)}</span><div class="add" data-add="${p.id}" data-sm="1">${addCtl(p, 1)}</div></div></div></article>`;
function fulfilSection() {
  return `<section class="sec ffx-s" aria-labelledby="sph"><div class="wrap">
    ${sh('<span id="sph">Two easy ways to shop</span>', "Choose at checkout. Every product page shows whether it can ship.")}
    <div class="ways">
      <div class="way"><span class="wi">${ic("store", 26, 1.7)}</span><div><h3>Free Store Pickup</h3><p>Order online and collect your groceries at our Memphis location once your order is ready.</p>
        <p class="wx">${STORE.addr}, ${STORE.cityLong}</p><button class="btn ghost" type="button" data-act="shop-pickup">Shop for pickup</button></div></div>
      ${SHIP_ON ? `<div class="way"><span class="wi">${ic("truck", 26, 1.7)}</span><div><h3>Shipping</h3><p>Order African and Caribbean groceries online and we ship them with FedEx from Memphis to your door.</p>
        <p class="wx">Shipping cost is calculated at checkout from your address.${CFG.shipping?.pickupOnlyNote ? " " + esc(CFG.shipping.pickupOnlyNote) : ""}</p><a class="btn ghost" href="#shipping-info">Shipping details</a></div></div>` : ""}
    </div>
  </div></section>`;
}
function pHome() {
  const s = sig().slice(0, 5);
  const afr = AFR.map(byId).filter(Boolean);
  const car = inCat("caribbean");
  const pan = PAN.map(byId).filter(Boolean);
  const heroP = ["juntu-baobab-powder", "juntu-thiakry", "juntu-red-palm-oil"].map(byId).filter(Boolean);
  const rv = S.recent.map(byId).filter(Boolean).slice(0, 5);
  return `
  <section class="hero">
    <div class="hero-img"><picture><source media="(max-width:760px)" srcset="assets/brand/hero-m.webp" width="900" height="398"><img src="assets/brand/hero-1600.webp" alt="Wooden bowls of rice, black-eyed peas, millet, spices and dried hibiscus with plantain and cassava" width="1600" height="1067" fetchpriority="high"></picture></div>
    <div class="wrap hero-in">
      <div class="hero-copy">
        <span class="eyebrow">African &amp; Caribbean grocery · Memphis</span>
        <h1 class="disp">Groceries from home, packed in Memphis.</h1>
        <p class="lead">Palm oil, thiakry, fufu and the brands you know, straight from our shelves on E Shelby Dr. Pick up in the store or get it shipped.</p>
        <div class="ctas"><a class="btn lg" href="#shop">${ic("bag", 18, 2)} Shop Now</a><a class="btn ghost lg" href="#juntu-collection">Discover Juntu Products</a></div>
        <div class="facts"><span>${ic("store", 18)} Free pickup in Memphis</span>${SHIP_ON ? `<span>${ic("truck", 18)} FedEx shipping across the U.S.</span>` : ""}<span>${ic("check", 18)} ${P.length} products online</span></div>
      </div>
      <div class="hero-prods"><div class="hp-h"><span>Our own label</span><a class="more" href="#juntu-collection">Shop the collection →</a></div>
        <div class="hp">${heroP.map(p => `<a href="#p-${p.id}"><span><img src="assets/products/${p.img}-cut.webp" alt="${esc(alt(p))}" width="200" height="240"></span>${esc(p.name.replace(/^Juntu /, ""))}<b>${pmoney(p)}</b></a>`).join("")}</div></div>
    </div>
  </section>

  <section class="sec dsec" aria-labelledby="dh"><div class="wrap">
    ${sh('<span id="dh">Shop by department</span>', "", '<a class="more" href="#shop">Shop all →</a>')}
    <div class="depts" role="list">${deptLive().map(d => `<a class="dep" role="listitem" href="${d.href}"><span class="c${d.pk ? " pk" : ""}"><img src="${d.img}" alt="" width="160" height="160" loading="lazy"></span>${esc(d.name)}<small>${inCat(d.cat).length} product${inCat(d.cat).length === 1 ? "" : "s"}</small></a>`).join("")}</div>
  </div></section>

  <section class="sec" style="padding-top:0" aria-labelledby="fh"><div class="wrap">
    ${sh('<span id="fh">Shop our shelves</span>', "Everyday West African staples from our Memphis shelves.", '<a class="more" href="#shop">See all ' + P.length + ' →</a>')}
    <div class="tabs" role="tablist" aria-label="Product groups">${featTabs.filter(([k]) => k === "all" || inCat(k).length).map(([k, t]) => `<button type="button" role="tab" data-act="tab" data-k="${k}" aria-selected="${featTab === k}">${t}</button>`).join("")}</div>
    <div id="featgrid">${grid(featList(), "g6")}</div>
  </div></section>

  ${tourSection()}

  <section class="sig" aria-labelledby="sgh"><div class="wrap">
    <div class="sig-panel">
      <div class="sig-brand">
        <img class="sig-logo" src="assets/brand/juntu-logo-160.webp" alt="Juntu Market LLC logo" width="120" height="120" loading="lazy">
        <span class="sig-k">Our own label</span>
        <h2 id="sgh" class="disp">The Juntu label.</h2>
        <p>Traditional West African ingredients packed under our own name — red palm oil, baobab, thiakry, noflaye, arraw and thiéré couscous, each carrying the Juntu Market label from our Memphis store.</p>
        <a class="btn gold" href="#juntu-collection">Shop the Juntu Collection</a>
      </div>
      <div class="sig-grid">${s.map(sigCard).join("")}</div>
    </div>
  </div></section>

  <section class="sec" aria-labelledby="ah"><div class="wrap feat">
    <a class="feat-img afr" href="#shop-african"><img src="assets/brand/pantry-wide.webp" alt="Kente cloth beneath bowls of hibiscus, rice, beans, millet, flour and spices with cassava, plantain and palm oil" width="1000" height="667" loading="lazy">
      <div><span class="fi-k">African Favorites</span><h2 id="ah">The flavors of a West African kitchen.</h2><p>Sardines, noodles and the everyday staples you grew up cooking with.</p><b>Shop African Favorites →</b></div></a>
    <div class="grid g3 rail">${afr.map(card).join("")}</div>
  </div></section>

${car.length ? `  <section class="sec" style="padding-top:0" aria-labelledby="ch"><div class="wrap"><div class="carib">
    <div class="carib-img"><img src="assets/brand/caribbean-wide.webp" alt="Red kidney beans for rice and peas beside scotch bonnet peppers and whole cloves" width="640" height="320" loading="lazy"></div>
    <div class="carib-body"><span class="eyebrow carib-k">Caribbean Favorites</span>
      <h2 id="ch">A taste of the islands, too.</h2><p>Pantry essentials loved across the Caribbean.</p>
      <div class="hcards">${car.map(hcard).join("")}</div>
      <p class="ask">${ic("chat", 18)}<span>Looking for a Caribbean staple you don’t see online? Our store carries more — ${callLine()}.</span></p>
      <a class="more" href="#shop-caribbean">Shop Caribbean Favorites →</a>
    </div></div></div></section>` : ""}

  <section class="sec" style="padding-top:0" aria-labelledby="ph"><div class="wrap">
    ${sh('<span id="ph">Pantry essentials</span>', "Evaporated milk, luncheon loaf and the cupboard basics.", '<a class="more" href="#shop-pantry">Shop pantry →</a>')}
    <div class="plist">${pan.map(hcard).join("")}</div>
  </div></section>

  ${fulfilSection()}

  ${storeSection()}

  <section class="sec"><div class="wrap">${trust()}</div></section>

  ${rv.length ? `<section class="sec" style="padding-top:0"><div class="wrap">${sh("Recently viewed")}${grid(rv)}</div></section>` : ""}`;
}

function filtered(base) {
  let L = base.slice();
  if (F.brands.length) L = L.filter(p => F.brands.includes(p.brand));
  const mn = parseFloat(F.min), mx = parseFloat(F.max);
  if (!isNaN(mn)) L = L.filter(p => p.price >= mn);
  if (!isNaN(mx)) L = L.filter(p => p.price <= mx);
  const by = { "price-asc": (a, b) => (a.price ?? 1e9) - (b.price ?? 1e9), "price-desc": (a, b) => (b.price ?? -1) - (a.price ?? -1), "az": (a, b) => a.name.localeCompare(b.name), "za": (a, b) => b.name.localeCompare(a.name) }[F.sort];
  if (by) L.sort(by);
  return L;
}
function pShop(cat, isSearch, special) {
  const sn = special === "senegalese";
  const base = isSearch ? search(Q) : sn ? P.filter(SEO.isSenegalese) : cat ? inCat(cat) : P;
  const L = filtered(base);
  const brands = [...new Set(base.map(p => p.brand).filter(Boolean))].sort();
  const title = isSearch ? `Results for “${esc(Q)}”` : sn ? "Senegalese groceries" : cat ? esc(catName(cat)) : "Shop all products";
  const intro = cat && SEO.CAT_TEXT[cat] ? SEO.CAT_TEXT[cat].i : sn ? "Senegalese staples from our Memphis shelves: thiakry (dégué), baobab powder (bouye), arraw, peanut powder (noflaye), couscous (thiéré), netetou and more — shipped across the U.S. or ready for free pickup." : "";
  const sub = isSearch ? `${base.length} product${base.length === 1 ? "" : "s"} match your search.` : intro ? intro : cat === "caribbean" ? "Caribbean pantry favorites. Our Memphis store carries more in store — call to ask." : cat === "african" ? "Traditional grains, cooking oils, seasonings, beverages and pantry ingredients." : "African and Caribbean groceries, Juntu-label products and familiar brands.";
  const active = [...F.brands.map(b => `<button type="button" data-act="unbrand" data-b="${esc(b)}">${esc(b)} ✕</button>`), F.min || F.max ? `<button type="button" data-act="unprice">${F.min ? "$" + esc(F.min) : "$0"}–${F.max ? "$" + esc(F.max) : "any"} ✕</button>` : ""].join("");
  const empty = isSearch && !base.length;
  return `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>›<a href="#shop">Shop</a>${cat ? `›<span aria-current="page">${esc(catName(cat))}</span>` : ""}${sn ? `›<span aria-current="page">Senegalese groceries</span>` : ""}${isSearch ? "›<span>Search</span>" : ""}</nav>
  <h1 class="ptitle">${title}</h1><p class="psub">${sub}</p>
  ${empty ? emptySearch() : `<div class="shop">
    <aside class="filters" id="filters" aria-label="Filters">
      <div style="display:flex;justify-content:space-between;align-items:center" class="fbtn-close-row"><h2 style="font-size:18px;margin:0 0 12px">Filters</h2><button class="ibtn fbtn" type="button" data-act="close" aria-label="Close filters">${ic("x")}</button></div>
      <div class="fgroup"><h3>Category</h3>
        <label><input type="radio" name="fc" data-act="fcat" value="" ${!cat ? "checked" : ""}>All products<span class="ct">${P.length}</span></label>
        ${liveCats().map(c => `<label><input type="radio" name="fc" data-act="fcat" value="${c.id}" ${cat === c.id ? "checked" : ""}>${esc(c.short)}<span class="ct">${inCat(c.id).length}</span></label>`).join("")}</div>
      <div class="fgroup"><h3>Brand</h3>${brands.map(b => `<label><input type="checkbox" data-act="fbrand" value="${esc(b)}" ${F.brands.includes(b) ? "checked" : ""}>${esc(b)}<span class="ct">${base.filter(p => p.brand === b).length}</span></label>`).join("")}</div>
      <div class="fgroup"><h3>Price</h3><form class="prange" data-form="price"><label class="sr" for="pmin">Minimum price</label><input id="pmin" inputmode="decimal" placeholder="$ min" value="${esc(F.min)}"><span>–</span><label class="sr" for="pmax">Maximum price</label><input id="pmax" inputmode="decimal" placeholder="$ max" value="${esc(F.max)}"><button class="btn ghost" style="min-height:42px;padding:0 14px" type="submit">Go</button></form></div>
      <div class="fgroup"><button class="btn ghost block" type="button" data-act="clear-f">Clear all filters</button><button class="btn block fbtn" style="margin-top:10px" type="button" data-act="close">Show ${L.length} product${L.length === 1 ? "" : "s"}</button></div>
    </aside>
    <div>
      <div class="toolbar"><span class="rcount" role="status">${L.length} product${L.length === 1 ? "" : "s"}</span>
        <div style="display:flex;gap:10px;align-items:center"><button class="btn ghost fbtn" type="button" data-act="open-f" style="min-height:44px">Filters${F.brands.length || F.min || F.max ? " •" : ""}</button>
        <label class="sr" for="sort">Sort by</label><select id="sort" data-act="sort">
          ${[["featured", "Featured"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"], ["az", "Name: A–Z"], ["za", "Name: Z–A"]].map(([v, t]) => `<option value="${v}" ${F.sort === v ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
      ${active ? `<div class="chips">${active}<button type="button" data-act="clear-f">Clear all</button></div>` : ""}
      ${L.length ? grid(L) : `<div class="empty"><h3>No products match these filters</h3><p>Try removing a filter or widening the price range.</p><button class="btn" type="button" data-act="clear-f">Clear all filters</button></div>`}
    </div></div>`}</div>`;
}
function emptySearch() {
  return `<div class="empty" style="margin-bottom:28px"><h3>We couldn’t find “${esc(Q)}” online</h3><p>Check the spelling or try another name — for example “thiakry”, “dégué”, “bouye” or “noflaye”. Our Memphis store may also have it on the shelf — ${callLine()}.</p><div class="popq">${POPULAR.map(t => `<button type="button" data-act="q" data-q="${esc(t)}">${esc(t)}</button>`).join("")}</div></div>
  ${sh("Popular from our own label")}${grid(sig())}<div style="height:48px"></div>`;
}
const labelWall = () => { const seen = new Set(), L = (window.JUNTU_PRODUCTS || []).filter(p => p.lbl && p.cats.includes("juntu") && !seen.has(p.lbl) && seen.add(p.lbl));
  const im = p => `<img src="${lblPath(p.lbl, 480)}" alt="Juntu Market label: ${esc(p.name.replace(/^Juntu /, ""))}" width="480" height="480" loading="lazy">`;
  return L.length ? `<section class="lwall" aria-labelledby="lwh"><h2 id="lwh" class="disp">Our labels</h2><p>The original Juntu Market artwork on every pack — from Africa to your table.</p>
  <div class="lw-grid">${L.map(p => byId(p.id) ? `<a href="#p-${p.id}">${im(p)}</a>` : `<span>${im(p)}</span>`).join("")}</div></section>` : ""; };
function pCollection() {
  return `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>›<a href="#shop">Shop</a>›<span aria-current="page">Juntu Signature Collection</span></nav>
  <div class="colhead"><img src="assets/brand/juntu-logo-160.webp" alt="Juntu Market LLC logo" width="96" height="96">
    <div><span class="sig-k">Our own label</span><h1 class="disp">The Juntu label.</h1>
    <p>Traditional ingredients and familiar flavors brought together under our own brand. Every pack carries the Juntu Market label from our Memphis store${SHIP_ON ? ", and every Juntu product can be shipped" : ""}.</p></div></div>
  <div class="sig-grid col">${sig().map(sigCard).join("")}</div>
  ${labelWall()}
  <div class="card-box" style="margin:28px 0 56px"><b>Know it by another name?</b> Search works with the names you grew up with: thiakry or dégué, baobab or bouye, peanut powder or noflaye, arraw or millet granules, couscous or thiéré.</div></div>`;
}
function pdpBuy(p) {
  if (soldOut(p)) return `<span class="btn soon block" aria-disabled="true">Sold out</span>`;
  return `<div class="pbuy"><div class="step" role="group" aria-label="Quantity"><button type="button" data-act="pq-" aria-label="Decrease quantity">−</button><output id="pq" aria-live="polite">1</output><button type="button" data-act="pq+" aria-label="Increase quantity">+</button></div>
    <button class="btn lg" type="button" data-act="add-n" data-id="${p.id}">${ic("bag", 16, 2)} Add to cart</button></div>
    <button class="btn y lg block" type="button" data-act="buy-now" data-id="${p.id}" style="margin-top:10px">Buy now</button>`;
}
function pProduct(id) {
  const p = byId(id);
  if (!p) return notFound();
  S.recent = [id, ...S.recent.filter(x => x !== id)].slice(0, 8); save();
  const rel = P.filter(x => x.id !== id && x.cats.some(c => c === p.cats[0])).slice(0, 4);
  const more = rel.length < 4 ? P.filter(x => x.id !== id && !rel.includes(x)).slice(0, 4 - rel.length) : [];
  const c0 = p.cats[0];
  track.item(p);
  return `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>›<a href="#${c0 === "juntu" ? "juntu-collection" : "shop-" + c0}">${esc(catName(c0))}</a>›<span aria-current="page">${esc(p.name)}</span></nav>
  <div class="pdp">
    <div class="pdp-im"><button class="zoom" type="button" data-act="zoom" aria-label="Zoom product photo"><img id="pdpimg" fetchpriority="high" src="${imgL(p)}"${p.hi ? ` data-zoom="${ipath(p, 1600)}"` : ""} alt="${esc(alt(p))}" width="900" height="900"><span class="zh">${ic("zoom", 16)} Tap to zoom</span></button>${pdpViews(p)}</div>
    <div class="pinfo"><span class="br">${esc(p.brand)}</span><h1>${esc(p.name)}</h1>
      ${p.size ? `<div class="sz">${esc(p.size)}</div>` : `<div class="sz">Size: see package</div>`}
      <div class="price${pcls(p)}">${pmoney(p)}</div>${p.price > 0 ? `<p class="pnote">${soldOut(p) ? "Sold out for now — call the store to ask when it’s back." : p.avail === "in" ? "Available" : "Subject to availability — the store confirms your items before packing your order."}</p>` : `<div style="height:14px"></div>`}
      ${p.price > 0 ? pdpBuy(p) : `<a class="btn soon block" href="tel:${STORE.tel1}">${ic("phone", 16, 2)} Call to order</a>`}
      <div class="elig">
        ${!SHIP_ON ? "" : p.ship ? `<div>${ic("truck")}<span><b>Eligible for shipping</b><span>Shipping is calculated at checkout from your address.</span></span></div>` : `<div>${ic("truck")}<span><b>Not available for shipping</b><span>This item is pickup-only: collect it at our Memphis store.</span></span></div>`}
        <div>${ic("store")}<span><b>Free store pickup</b><span>${STORE.addr}, Memphis — we’ll notify you when it’s ready.</span></span></div>
      </div>
      <details class="acc" open><summary>Product information</summary><p>${esc(p.desc)}</p>${p.label ? `<p style="color:var(--mut)">${esc(p.label)}</p>` : ""}</details>
      <details class="acc"><summary>Ingredients &amp; allergens</summary><p>Please read the ingredient list and allergen information printed on the package before use. Questions? Call <a href="tel:${STORE.tel1}">${STORE.tel1d}</a>.</p></details>
      <details class="acc"><summary>Shipping &amp; pickup</summary><p>${p.ship ? "Available for FedEx shipping or free pickup in Memphis." : "Pickup-only item: collect from our Memphis store."} <a href="#shipping-info">Shipping information</a></p></details>
    </div>
  </div>
  <section style="padding-bottom:56px">${sh("You may also like")}${grid([...rel, ...more])}</section></div>`;
}
function pCart() {
  const L = lines();
  if (!L.length) return `<div class="wrap" style="padding:40px 0 64px"><div class="empty">${ic("bag", 40)}<h3>Your cart is empty</h3><p>Browse our departments or start with the Juntu Signature Collection.</p><div class="btns" style="justify-content:center"><a class="btn" href="#shop">Shop all products</a><a class="btn ghost" href="#juntu-collection">Juntu products</a></div></div></div>`;
  const blocked = conflicts().length || (S.mode === "ship" && shipCost() == null);
  return `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>›<span>Cart</span></nav><h1 class="ptitle">Your cart</h1><p class="psub">${count()} item${count() === 1 ? "" : "s"}</p>
  <div class="two"><div>${L.map(lineHtml).join("")}<div style="margin-top:16px"><a href="#shop">← Continue shopping</a></div></div>
  <aside class="sum" aria-label="Order summary"><h2>Order summary</h2>
    ${modeToggle()}
    ${rateBlock("c")}${conflictBlock()}${totals()}
    <a class="btn block" href="#checkout" style="margin-top:14px" ${blocked ? 'aria-disabled="true" data-blocked="1"' : ""}>Proceed to checkout</a>
    <p class="note" style="text-align:center">${ic("lock", 14)} Guest checkout — no account needed</p></aside></div></div>`;
}

/* checkout */
const TEST = { email: "test.customer@example.com", phone: "(901) 555-0142", first: "Aminata", last: "Test", a1: "1200 Example Ave", a2: "", city: "Atlanta", st: "GA", zip: "30303" };
function field(k, label, type = "text", ac = "", w = false, opt = false) {
  const v = co.d[k] ?? "";
  return `<div class="f${w ? " w" : ""}"><label for="co-${k}">${label}${opt ? ' <span style="color:var(--mut);font-weight:500">(optional)</span>' : ""}</label><input id="co-${k}" name="${k}" type="${type}" autocomplete="${ac}" value="${esc(v)}" ${opt ? "" : "required"} aria-describedby="e-${k}"><span class="err" id="e-${k}"></span></div>`;
}
function summaryBox() {
  return `<aside class="sum" aria-label="Order summary"><h2>Order summary</h2>${lines().map(l => `<div class="li" style="grid-template-columns:56px minmax(0,1fr) auto"><img src="${imgS(l.p)}" alt="" width="56" height="56" style="width:56px;height:56px"><div><span class="n">${esc(l.p.name)}</span><div class="m">Qty ${l.qty}</div></div><div class="t">${money(l.qty * l.p.price)}</div></div>`).join("")}<div style="height:10px"></div>${totals()}<p class="note" style="margin-top:10px">Items are subject to availability: the store confirms your order before packing it.</p></aside>`;
}
function pCheckout() {
  if (!lines().length) return pCart();
  if (conflicts().length) { co.step = 1; }
  const st = co.step;
  const steps = `<ol class="steps" aria-label="Checkout steps"><li class="on"><i>1</i>Cart</li><li class="${st >= 1 ? "on" : ""}"><i>2</i>Contact &amp; fulfillment</li><li class="${st >= 2 ? "on" : ""}"><i>3</i>Payment</li><li><i>4</i>Confirmation</li></ol>`;
  let body;
  if (st === 1) {
    body = `<form id="coform" novalidate>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px"><span class="testtag">Demo checkout — test data only</span><button class="link" type="button" data-act="testdata">Fill in test customer</button></div>
    <fieldset><legend>Contact</legend><div class="fl">${field("email", "Email", "email", "email", true)}${field("phone", "Mobile phone", "tel", "tel", true)}${field("first", "First name", "text", "given-name")}${field("last", "Last name", "text", "family-name")}</div></fieldset>
    <fieldset><legend>Fulfillment</legend>
      ${modeToggle()}
      ${conflictBlock()}
      ${S.mode === "pickup" ? `<div class="addr" style="border:0">${ic("store")}<div>Juntu African Market<span>${STORE.addr}, ${STORE.city}</span><span>Free. We’ll text and email you when your order is ready for pickup.</span></div></div>`
      : STRIPE() ? rateBlock("co")
      : `<div class="fl">${field("a1", "Street address", "text", "address-line1", true)}${field("a2", "Apartment, suite, etc.", "text", "address-line2", true, true)}${field("city", "City", "text", "address-level2")}<div class="f"><label for="co-st">State</label><input id="co-st" name="st" maxlength="2" autocomplete="address-level1" value="${esc(co.d.st || "")}" required aria-describedby="e-st" style="text-transform:uppercase"><span class="err" id="e-st"></span></div>
      <div class="f w"><label for="co-zip">ZIP code</label><input id="co-zip" name="zip" inputmode="numeric" maxlength="5" autocomplete="postal-code" value="${esc(co.d.zip || S.zip)}" required aria-describedby="e-zip" data-act="cozip"><span class="err" id="e-zip"></span></div></div>
      ${rates() ? `<div class="rates" role="radiogroup" aria-label="Shipping options" style="margin-top:10px">${rates().map(x => `<label><input type="radio" name="rate-co" value="${x.id}" data-act="rate" ${S.rate === x.id ? "checked" : ""}><span>${x.name}<br><small class="note">${x.eta}</small></span><span class="rp">${money(x.cost)}</span></label>`).join("")}</div>${DEMO ? `<p class="note">Illustrative estimate — not a carrier quote.</p>` : ""}` : ""}`}
    </fieldset>
    <button class="btn block" type="submit" ${conflicts().length || (STRIPE() && S.mode === "ship" && !rates()) ? "disabled" : ""}>Continue to payment</button></form>`;
  } else {
    const d = co.d;
    body = `<div class="card-box" style="margin-top:0"><div style="display:flex;justify-content:space-between;gap:10px"><b>Contact</b><button class="link" type="button" data-act="co-back">Change</button></div><p style="margin:6px 0 0">${esc(d.first)} ${esc(d.last)} · ${esc(d.email)} · ${esc(d.phone)}</p></div>
    <div class="card-box"><div style="display:flex;justify-content:space-between;gap:10px"><b>${S.mode === "pickup" ? "Store pickup" : "Ship to"}</b><button class="link" type="button" data-act="co-back">Change</button></div><p style="margin:6px 0 0">${S.mode === "pickup" ? `Juntu African Market, ${STORE.addr}, ${STORE.city}` : STRIPE() ? `${esc((rates() || []).find(x => x.id === S.rate)?.name || (rates() || [])[0]?.name || "")} · address entered on the payment page` : `${esc(d.a1)}${d.a2 ? ", " + esc(d.a2) : ""}, ${esc(d.city)}, ${esc((d.st || "").toUpperCase())} ${esc(d.zip)} · ${esc((rates() || []).find(x => x.id === S.rate)?.name || "")}`}</p></div>
    ${STRIPE() ? `<fieldset><legend>Payment</legend><div class="paybox">
      <label><input type="radio" name="pay" checked><span><b>Credit &amp; debit cards · Apple Pay · Google Pay</b><small>You’ll pay on Stripe’s secure checkout page. Juntu never sees your card number.</small></span></label>
    </div></fieldset>
    <p class="err" id="payerr" role="alert"></p>
    <button class="btn block" type="button" data-act="pay">${ic("lock", 18)} Pay securely · ${money(subtotal() + (shipCost() || 0))}</button>
    <p class="note" style="text-align:center">Secure payment by Stripe. A receipt is emailed to you.</p>` : `<fieldset><legend>Payment</legend><div class="paybox">
      <label><input type="radio" name="pay" checked><span><b>Simulated test payment</b><small>Demo only — no card details are collected and no money is charged.</small></span></label>
      <label class="dis"><input type="radio" name="pay" disabled><span><b>Credit &amp; debit cards · Apple Pay · Google Pay</b><small>Provided by Stripe’s secure checkout when payments are switched on.</small></span></label>
    </div></fieldset>
    <button class="btn block" type="button" data-act="place">Place test order · ${money(subtotal() + (shipCost() || 0))}</button>
    <p class="note" style="text-align:center">Test order only — no card is charged.</p>`}`;
  }
  return `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>›<a href="#cart">Cart</a>›<span>Checkout</span></nav><h1 class="ptitle">Checkout</h1>${steps}
  <div class="two"><div>${body}</div>${summaryBox()}</div></div>`;
}
function placeOrder() {
  const L = lines();
  const n = "JM-T" + (1001 + S.orders.length);
  const o = { n, date: new Date().toISOString(), mode: S.mode, rate: S.mode === "ship" ? ((rates() || []).find(x => x.id === S.rate) || {}).name : "", ship: shipCost() || 0,
    sub: subtotal(), items: L.map(l => ({ id: l.p.id, name: l.p.name, qty: l.qty, price: l.p.price })), first: co.d.first, email: co.d.email,
    to: S.mode === "ship" ? `${co.d.city}, ${(co.d.st || "").toUpperCase()} ${co.d.zip}` : "" };
  S.orders.unshift(o); S.cart = []; save(); co = { step: 1, d: co.d };
  go("order-" + n);
}
async function payWithStripe(btn) {
  const er = $("#payerr"); if (er) er.textContent = "";
  btn.disabled = true; const label = btn.innerHTML; btn.textContent = "Opening secure payment…";
  try {
    const r = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ items: S.cart.map(l => ({ id: l.id, qty: l.qty })), mode: S.mode, rate: ((rates() || []).find(x => x.id === S.rate) || (rates() || [])[0] || {}).id || "", zip: S.zip,
        email: co.d.email, phone: co.d.phone, first: co.d.first, last: co.d.last }) });
    const out = await r.json().catch(() => ({}));
    if (r.ok && out.url) {
      track.checkout(out.no);
      if (out.no) { S.track = [{ no: out.no, email: (co.d.email || "").toLowerCase(), mode: S.mode, date: new Date().toISOString() }, ...(S.track || []).filter(t => t.no !== out.no)].slice(0, 30); save(); }
      location.href = out.url; return;
    }
    if (out.error === "ship_service_unavailable") LIVE = { key: "", list: [], busy: false };   // re-price on the next change
    if (out.error === "not_configured") { payOff = true; render(); toast("Card payments aren’t switched on yet — you can place a test order."); return; }
    const why = { pickup_only_item: "One of your items is pickup-only. Switch to store pickup or remove it.", invalid_item: "Your cart changed. Please review it and try again.", sold_out: "One of your items just sold out. Please remove it and try again.", shipping_not_configured: SHIP_CLOSED, ship_service_unavailable: "That FedEx service isn’t available for your ZIP code right now. Please choose another shipping option.", ship_quote: SHIP_WHY[out.reason] || "Please check your delivery ZIP code." };
    throw new Error(why[out.error] || "");
  } catch (e) {
    btn.disabled = false; btn.innerHTML = label;
    if (er) er.innerHTML = `${esc(e.message || "We couldn’t open the payment page.")} If this keeps happening, call <a href="tel:${STORE.tel1}">${STORE.tel1d}</a>.`;
  }
}
const hashParams = () => new URLSearchParams((location.hash.split("?")[1] || ""));
function pPaid() {
  const no = (hashParams().get("no") || "").toUpperCase(), t = (S.track || []).find(x => x.no === no);
  return `<div class="wrap"><div class="conf">
    <div class="tick">${ic("check", 32, 2.4)}</div>
    <h1 class="ptitle">Thank you for your order.</h1>
    ${no ? `<p class="psub">Your order number is <b>${esc(no)}</b>. Keep it to track your order.</p>` : ""}
    <p class="psub">Your payment went through. ${S.mode === "pickup" ? "We’ll text you when your order is ready — please wait for that message before coming to the store." : "Once your package ships with FedEx, your tracking number appears on the order tracking page."}</p>
    ${no ? `<div class="btns" style="justify-content:center;margin-bottom:10px"><a class="btn ghost" href="#track?no=${encodeURIComponent(no)}${t ? "&email=" + encodeURIComponent(t.email) : ""}">Track this order</a></div>` : ""}
    ${S.mode === "pickup" ? `<div class="card-box"><b>Pickup location</b><p style="margin:6px 0 0">Juntu African Market · ${STORE.addr}, ${STORE.city} · <a href="${STORE.map}" target="_blank" rel="noopener">Get directions</a></p></div>` : ""}
    <p class="note">Questions about your order? Call <a href="tel:${STORE.tel1}">${STORE.tel1d}</a>.</p>
    <div class="btns"><a class="btn" href="#shop">Continue shopping</a></div>
  </div></div>`;
}
function statusList(o) {
  const st = o.mode === "pickup" ? ["Order received", "Being prepared", "Ready for pickup", "Picked up"] : ["Order received", "Packed", "Shipped", "Delivered"];
  return `<ol class="status">${st.map((s, i) => `<li class="${i === 0 ? "on" : ""}">${i === 0 ? ic("check", 14, 2.4) + " " : ""}${s}</li>`).join("")}</ol>`;
}
function pOrder(n) {
  const o = S.orders.find(x => x.n === n);
  if (!o) return notFound();
  return `<div class="wrap"><div class="conf">
    <div class="tick">${ic("check", 32, 2.4)}</div><span class="testtag">Test order — no payment was taken</span>
    <h1 class="ptitle">Thank you${o.first ? ", " + esc(o.first) : ""}.</h1>
    <p class="psub">Order <b>${esc(o.n)}</b> has been received. ${o.mode === "pickup" ? "We’ll notify you by text and email when it’s ready — please wait for that message before coming to the store." : "You’ll receive tracking details by email once your package ships."}</p>
    ${statusList(o)}
    <div class="card-box">${o.items.map(i => `<div class="tot"><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.qty * i.price)}</span></div>`).join("")}
      <div class="tot" style="border-top:1px solid var(--line);margin-top:8px;padding-top:10px"><span>Subtotal</span><span>${money(o.sub)}</span></div>
      <div class="tot"><span>${o.mode === "pickup" ? "Store pickup" : esc(o.rate) + " (estimate)"}</span><span>${o.mode === "pickup" ? "Free" : money(o.ship)}</span></div>
      <div class="tot big"><span>Total before tax</span><span>${money(o.sub + o.ship)}</span></div></div>
    <div class="card-box"><b>${o.mode === "pickup" ? "Pickup location" : "Shipping to"}</b><p style="margin:6px 0 0">${o.mode === "pickup" ? `Juntu African Market · ${STORE.addr}, ${STORE.city} · <a href="${STORE.map}" target="_blank" rel="noopener">Get directions</a>` : esc(o.to)}</p></div>
    <div class="btns"><a class="btn" href="#shop">Continue shopping</a><a class="btn ghost" href="#account">View my orders</a></div>
  </div></div>`;
}
function pAccount() {
  const rv = S.recent.map(byId).filter(Boolean).slice(0, 4);
  return `<div class="wrap prose" style="max-width:980px"><nav class="crumbs"><a href="#home">Home</a>›<span>Account</span></nav><h1 class="ptitle">My account</h1>
  <p class="psub">No account or password needed: you check out as a guest. Orders you place on this phone or computer are listed here, so you can track them or buy again in one tap.</p>

  <h2>Your orders</h2>
  ${(S.track || []).length ? `<p class="note">Orders placed on this device. Tap one to see its status and FedEx tracking.</p>${S.track.map(t => `<div class="card-box"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(t.no)}</b><span style="color:var(--mut)">${new Date(t.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ${t.mode === "pickup" ? "Store pickup" : "Shipping"}</span></div><div class="btns" style="margin-top:10px"><a class="btn" href="#track?no=${encodeURIComponent(t.no)}&email=${encodeURIComponent(t.email)}">Track order</a></div></div>`).join("")}` : ""}
  <p class="note">Ordered on another phone or computer? <a href="#track">Track with your order number and email</a>.</p>
  ${S.orders.length ? S.orders.map(o => `<div class="card-box"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(o.n)} <span class="testtag" style="margin:0 0 0 6px">Test</span></b><span style="color:var(--mut)">${new Date(o.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ${o.mode === "pickup" ? "Store pickup" : "Shipping"}</span></div>
    <p style="margin:6px 0 12px">${o.items.map(i => `${esc(i.name)} × ${i.qty}`).join(", ")}</p><div class="btns"><button class="btn" type="button" data-act="reorder" data-n="${esc(o.n)}">Buy again</button><a class="btn ghost" href="#order-${esc(o.n)}">View order</a></div></div>`).join("")
  : `<p style="color:var(--mut)">No orders yet. Orders you place will appear here with a <b>Buy again</b> button.</p>`}
  ${rv.length ? `<h2>Recently viewed</h2>${grid(rv)}` : ""}</div>`;
}
function pTrack() {
  const q = hashParams(), no = q.get("no") || "", em = q.get("email") || ((S.track || []).find(t => t.no === no.toUpperCase()) || {}).email || "";
  const mine = (S.track || []).filter(t => t.no !== no.toUpperCase()).slice(0, 5);
  if (no && em) setTimeout(() => { const f = $("#trackform"); if (f) f.requestSubmit(); }, 0);
  return `<div class="wrap prose"><nav class="crumbs"><a href="#home">Home</a>›<span>Order tracking</span></nav><h1 class="ptitle">Track your order</h1>
  <p class="psub">Enter your order number (it starts with JM-) and the email you used at checkout.</p>
  <form id="trackform" class="card-box fl" novalidate><div class="f"><label for="tn">Order number</label><input id="tn" placeholder="e.g. JM-261208-K7QD" value="${esc(no)}" autocapitalize="characters" required></div><div class="f"><label for="te">Email</label><input id="te" type="email" autocomplete="email" value="${esc(em)}" required></div><div class="f w"><button class="btn" type="submit">Find my order</button></div></form><div id="trackres" role="status"></div>
  ${mine.length ? `<h2>Orders placed on this device</h2>${mine.map(t => `<p><a href="#track?no=${encodeURIComponent(t.no)}&email=${encodeURIComponent(t.email)}">${esc(t.no)}</a> · ${new Date(t.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · ${t.mode === "pickup" ? "Store pickup" : "Shipping"}</p>`).join("")}` : ""}</div>`;
}
const fedexLink = n => `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(n)}`;
function liveStatus(o) {
  const ship = o.mode === "ship";
  const steps = ship ? [["received", "Order received"], ["packed", "Packed"], ["shipped", "Shipped with FedEx"], ["delivered", "Delivered"]]
    : [["received", "Order received"], ["packed", "Being prepared"], ["ready", "Ready for pickup"], ["picked_up", "Picked up"]];
  const at = s => (o.history || []).slice().reverse().find(h => h.s === s)?.at;
  const idx = Math.max(-1, steps.findIndex(([k]) => k === o.status));
  const when = d => d ? ` <small class="note">${new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</small>` : "";
  if (o.status === "pending") return `<p class="note">We haven’t received the payment for this order yet. If you just paid, check again in a minute.</p>`;
  if (o.status === "cancelled") return `<p class="err">This order was cancelled. Questions? ${callLine()}.</p>`;
  return `<ol class="status">${steps.map(([k, label], i) => `<li class="${i <= idx ? "on" : ""}">${i <= idx ? ic("check", 14, 2.4) + " " : ""}${label}${i <= idx ? when(at(k)) : ""}</li>`).join("")}</ol>
    ${ship && o.tracking ? `<div class="card-box" style="margin-top:12px"><b>FedEx tracking number</b><p style="margin:6px 0 12px;font-size:18px;letter-spacing:.5px">${esc(o.tracking)}</p><a class="btn" href="${fedexLink(o.tracking)}" target="_blank" rel="noopener">Track on FedEx</a></div>`
      : ship ? `<p class="note">Your FedEx tracking number will appear here as soon as your package ships.</p>`
      : o.status === "ready" ? `<p><b>Your order is ready.</b> Come to ${STORE.addr} — bring your order number.</p>` : `<p class="note">We’ll text you when your order is ready for pickup.</p>`}`;
}
function infoPage(t, html) { return `<div class="wrap prose"><nav class="crumbs"><a href="#home">Home</a>›<span>${t}</span></nav><h1 class="ptitle">${t}</h1>${html}</div>`; }
function pAbout() {
  return `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>›<span aria-current="page">About us</span></nav></div>
  <section class="sec" style="padding-top:14px"><div class="wrap store">
    <div class="store-ph">${photo(0, true)}</div>
    <div><h1 class="ptitle">About Juntu African Market</h1>
      <p class="psub">Groceries from home, packed in Memphis.</p>
      <p>Juntu African Market — <i>Your Taste of Africa &amp; the Caribbean</i> — is the grocery store of Juntu Market LLC (dba of African &amp; Caribbean Market LLC) at ${STORE.addr}, ${STORE.cityLong}. Our shelves carry the rice, grains, flours, cooking oils, seasonings, drinks and pantry staples that West African and Caribbean families cook with every day, along with traditional ingredients packed under our own Juntu label.</p>
      <p>We don’t only serve Memphis. We pack customer orders at the store and send them with FedEx to customers across the United States, so the West African diaspora can find familiar Senegalese, Nigerian, Ghanaian and Caribbean products wherever they live. Shoppers in Memphis can order online and pick up for free.</p>
      <div class="btns"><a class="btn" href="#shop">${ic("bag", 18, 2)} Shop online</a><a class="btn ghost" href="#visit">Visit our store</a></div>
    </div>
  </div></section>
  <section class="sec" style="padding-top:0"><div class="wrap"><div class="about">
    <div><h2>What you’ll find</h2>
      <p>Everything in our online shop can be shipped or picked up, including the Juntu Signature Collection. In the store you’ll also find our halal meat and fish market and fresh vegetables.</p>
      <p>Know a product by its Wolof, French or local name? Search for it the way you say it — thiakry or dégué, bouye or baobab, noflaye or peanut powder, thiéré or couscous.</p></div>
    <ul>
      <li>${ic("check", 17, 2.4)}<a href="#juntu-collection">Juntu Signature Collection</a></li>
      <li>${ic("check", 17, 2.4)}<a href="#senegalese">Senegalese groceries</a></li>
      <li>${ic("check", 17, 2.4)}<a href="#shop-african">West African favorites</a></li>
      <li>${ic("check", 17, 2.4)}<a href="#shipping-info">Shipping across the U.S.</a></li>
      <li>${ic("check", 17, 2.4)}<a href="#pickup">Free local pickup in Memphis</a></li>
      <li>${ic("check", 17, 2.4)}<a href="#contact">Contact us</a></li>
    </ul>
  </div></div></section>`;
}
function pVisit() {
  return `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>›<span aria-current="page">Our Memphis Market</span></nav></div>
  ${storeSection(true)}
  <section class="sec" style="padding-top:0"><div class="wrap"><div class="about">
    <div><h2>A Memphis market with Africa and the Caribbean on its shelves.</h2>
      <p>Juntu African Market — <i>Your Taste of Africa &amp; the Caribbean</i> — is the grocery store of Juntu Market LLC. Alongside familiar brands, we offer traditional ingredients under our own Juntu label.</p>
      <p>Our shelves are now online too: order from anywhere, collect for free in Memphis, or have your groceries shipped.</p></div>
    <ul>
      <li>${ic("check", 17, 2.4)}Halal meat: beef, lamb, goat &amp; chicken (in store)</li>
      <li>${ic("check", 17, 2.4)}Meat &amp; fish market (in store)</li>
      <li>${ic("check", 17, 2.4)}Fresh vegetables (in store)</li>
      <li>${ic("check", 17, 2.4)}Rice, grains, flour &amp; legumes</li>
      <li>${ic("check", 17, 2.4)}Cooking oils, seasonings &amp; beverages</li>
      <li>${ic("check", 17, 2.4)}The Juntu Signature Collection</li>
    </ul>
  </div></div></section>
  <section class="sec" style="padding-top:0" aria-labelledby="aisleh"><div class="wrap">
    <h2 id="aisleh">Inside our aisles</h2>
    <div class="mk-gal" style="max-width:720px">${AISLES.map(i => photo(i)).join("")}</div>
  </div></section>`;
}
function pPickup() {
  return `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a>›<span aria-current="page">Free store pickup</span></nav></div>
  <section class="sec" style="padding-top:14px"><div class="wrap store">
    <div class="store-ph">${photo(0, true)}</div>
    <div><h1 class="ptitle">Free Local Pickup in Memphis</h1><p>Order online and collect your groceries at our Memphis location once your order is ready. Pickup is always free.</p>
      <p>Handy for shoppers across the Memphis area — ${SEO.AREA.slice(1).join(", ").replace(/, ([^,]*)$/, " and $1")} — and for anyone passing through on E Shelby Dr.</p>
      <ol class="how"><li><b>Shop online</b><span>Add groceries to your cart and choose <i>Store pickup</i>.</span></li><li><b>Place your order</b><span>Check out with your contact details.</span></li><li><b>Wait for our message</b><span>We let you know when your order is ready.</span></li><li><b>Collect in store</b><span>Bring your order number to ${STORE.addr}.</span></li></ol>
      ${storeInfo("h2")}</div>
  </div></section>`;
}
function pFresh() {
  return infoPage("Halal meat, fish &amp; fresh produce", `<p class="psub">Our Memphis store has a halal meat and fish market and fresh vegetables. They aren’t in the online shop yet: call us to check today’s selection or to order.</p>
  <div class="dept" style="margin-top:0"><div><b>Halal meat</b><span>Beef, lamb, goat and chicken</span></div><div><b>Fish</b><span>From our meat &amp; fish market</span></div><div><b>Fresh vegetables</b><span>Seasonal selection in store</span></div></div>
  <div class="card-box"><b>Ask about today’s selection</b><p style="margin:6px 0 12px">Call us to check what’s available.</p>${storeBtns()}</div>`);
}
/* Shipping price table, generated from config.shipping.flat so the FAQ always matches checkout */
const FLATCFG = CFG.shipping?.flat;
const shipTable = () => !FLATCFG ? "" : `<table class="shipt"><thead><tr><th>Package weight</th><th>Most states</th><th>Western states*</th></tr></thead><tbody>${FLATCFG.tiers.map((t, i) => `<tr><td>${i ? `${FLATCFG.tiers[i - 1].upToLb}–${t.upToLb} lb` : `Up to ${t.upToLb} lb`}</td><td>${money(t.close)}</td><td>${money(t.far)}</td></tr>`).join("")}</tbody></table><p class="note">*ZIP codes starting with ${FLATCFG.farZipStarts.join(" or ")} (Arizona, California, Colorado, Idaho, Nevada, New Mexico, Oregon, Utah, Washington, Wyoming and nearby). Package weight is the weight of your products plus about ${FLATCFG.boxLb} lb for the box and packing.</p>`;
const EXPRESS_TXT = CFG.shipping?.express?.enabled ? `<p>In a hurry? After you enter your ZIP code, your cart can also offer faster FedEx services (${(CFG.shipping.express.services || []).map(x => esc(x.name)).join(", ")}). Their price is what FedEx charges for your ZIP code and package, shown before you pay.</p>` : "";
const SHIP_FAQ = !FLATCFG ? [] : [
  ["Which carrier do you ship with?", "We ship every order with FedEx. After a year of sending groceries from Memphis to customers across the country, FedEx has been the most reliable and fastest for us, and using one carrier keeps things simple: one tracking system and one price list. Our orders go out from FedEx right here in Memphis, its home city."],
  ["How do I track my order?", `Your order number (it starts with JM-) is shown after payment. Go to <a href="#track">Track your order</a> and enter it with the email you used at checkout. When we ship your package, your FedEx tracking number appears there with a <b>Track on FedEx</b> button. If you ordered on this phone or computer, your orders are also listed under <a href="#account">Account</a>.`],
  ["How much is shipping?", `FedEx Ground is one flat price per order, based on how heavy the package is and where it’s going:${shipTable()}${EXPRESS_TXT}`],
  ["How did you set these prices?", "We based them on what FedEx actually charged us to ship real customer orders from our Memphis store to Texas, Illinois, Indiana, Ohio, Georgia, Minnesota, Washington and more. Shipping to western states costs more, so the price is higher there."],
  ["Why a flat price instead of FedEx’s exact price?", "It’s simpler and there are no surprises: you see the exact shipping price in your cart as soon as you enter your ZIP code, before you pay. On some orders FedEx charges us a little more, on others a little less. The flat price also covers the box, tape and packing materials."],
  ["How long does delivery take?", `We ship with FedEx. With FedEx Ground, most orders arrive about ${FLATCFG.minDays}–${FLATCFG.maxDays} business days after we send them.${CFG.shipping?.express?.enabled ? " Need it sooner? Choose a faster FedEx service in your cart." : ""} Delivery times are FedEx estimates, not guarantees.`],
  ["Do you offer free shipping?", "Not at this time. Store pickup in Memphis is always free."],
  ["My order is over 30 lb. Can you ship it?", `Yes, but it needs more than one box, so we price it by phone. Please ${callLine()}, or choose store pickup.`],
  ["Do you ship to Alaska, Hawaii, Puerto Rico or military addresses?", `Not through the website yet. Please ${callLine()} and we’ll see what we can arrange.`],
  ["Does my ZIP code have to match my delivery address?", "Yes. The shipping price is set by the ZIP code you enter in your cart, so please use a delivery address in that ZIP code at payment."]
];
const DRAFT = `<div class="draft" role="note"><b>Draft for owner review.</b> This policy has not yet been approved by Juntu Market LLC and must be reviewed before publication. Questions in the meantime: <a href="tel:${STORE.tel1}">${STORE.tel1d}</a>.</div>`;
const pages = {
  "shipping-info": () => infoPage("Shipping &amp; Pickup", `<p class="psub">Two ways to get your groceries: free pickup at our Memphis store${SHIP_ON ? ", or FedEx shipping across the U.S." : ""}.</p>
    <h2>Free Store Pickup</h2><p>Order online and collect your groceries at ${STORE.addr}, ${STORE.cityLong} once your order is ready. Please wait for our message before coming to the store.</p>
    ${SHIP_ON ? `<h2>What can ship</h2><p>Everything in our online shop ships with FedEx from Memphis, including frozen foods and produce. Each product page also shows the free pickup option.</p>
    <h2>Shipping costs and timing</h2>${FLATCFG ? `<p>FedEx Ground is one flat price per order, based on package weight and distance from Memphis. Enter your ZIP code in the cart to see your price before you pay.</p>${shipTable()}${EXPRESS_TXT}<p>Most orders arrive about ${FLATCFG.minDays}–${FLATCFG.maxDays} business days after we ship them (FedEx estimate). Orders over 30 lb, and Alaska, Hawaii, Puerto Rico or military addresses: please ${callLine()}. <a href="#faq">More shipping questions</a>.</p>` : `<p>Shipping is calculated at checkout from your address and the weight of your order. You see the cost before you place your order.</p>`}` : ""}
    <p class="note" style="margin-top:20px">${DEMO ? "Preview note: shipping rules, fees and timelines are configurable and require owner confirmation before launch." : ""}</p>`),
  faq: () => infoPage("Frequently Asked Questions", `<p class="psub">Quick answers about shopping with Juntu African Market.</p>
    ${[["Where is the store?", `Juntu African Market is at ${STORE.addr}, ${STORE.cityLong}. <a href="${STORE.map}" target="_blank" rel="noopener">Get directions</a>.`],
       ["Is store pickup free?", "Yes. Choose <i>Store pickup</i> at checkout and we’ll let you know when your order is ready to collect."],
       ["Do you ship outside Memphis?", SHIP_ON ? "Yes, with FedEx to most U.S. addresses. Everything in our online shop can be shipped." : "Online orders are currently available for store pickup."],
       ...(SHIP_ON ? SHIP_FAQ : []),
       ["Do you ship frozen foods and produce?", `Yes. We ship frozen foods and produce with FedEx, as we have done for our customers for about a year. Questions about a specific item? ${callLine()}.`],
       ["What is the Juntu Signature Collection?", "Traditional ingredients packed under Juntu Market’s own label, such as red palm oil, baobab powder, thiakry, noflaye and arraw. <a href=\"#juntu-collection\">Shop the collection</a>."],
       ["I can’t find a product online.", `Our store carries more than is listed online — ${callLine()} and we’ll check for you.`],
       ["What are your store hours?", STORE.hours ? esc(STORE.hours) : `Please ${callLine()} for current store hours.`]
      ].map(([q, a]) => `<details class="acc"><summary>${q}</summary>${a.includes("<table") ? `<div class="acc-b">${a}</div>` : `<p>${a}</p>`}</details>`).join("")}`),
  returns: () => infoPage("Returns &amp; Refunds", `${DRAFT}<p class="psub">Juntu Market will publish its approved returns and refunds policy here before the online store opens.</p><div class="card-box"><b>Problem with an order?</b><p style="margin:6px 0 12px">Contact us with your order number and we’ll help.</p>${storeBtns()}</div>`),
  privacy: () => infoPage("Privacy Policy", `${DRAFT}<p class="psub">Juntu Market will publish its approved privacy policy here before the online store opens.</p><p>Draft summary: contact details are used only to process orders and send order updates.</p>`),
  terms: () => infoPage("Terms &amp; Conditions", `${DRAFT}<p class="psub">Juntu Market will publish its approved terms and conditions here before the online store opens.</p>`),
  contact: () => infoPage("Contact Us", `<p class="psub">We’re happy to help with orders, products and pickup.</p>
    <div class="addr">${ic("pin")}<div>Juntu African Market<span>${STORE.addr}, ${STORE.city}</span></div></div>
    <div class="addr">${ic("phone")}<div>Phone<span><a href="tel:${STORE.tel1}">${STORE.tel1d}</a>${STORE.tel2 ? ` · <a href="tel:${STORE.tel2}">${STORE.tel2d}</a>` : ""}</span></div></div>
    <div class="addr">${ic("store")}<div>Store hours<span>${STORE.hours ? esc(STORE.hours) : "Please call for current store hours."}</span></div></div>${storeBtns()}<div style="height:40px"></div>`)
};
function notFound() { return infoPage("Page not found", `<p class="psub">This page isn’t available.</p><a class="btn" href="#shop">Continue shopping</a>`); }

/* ---------- router ---------- */
let route = "home";
function setLD(o) { let s = $("#ldp"); if (!s) { s = document.createElement("script"); s.type = "application/ld+json"; s.id = "ldp"; document.head.appendChild(s); } s.textContent = o ? JSON.stringify(o) : ""; }
/* Pages have real addresses (/shop/…, /products/…, /visit-our-store/ — see seo.js). Cart, checkout, search
   and order screens stay on the home page as "/#cart", "/#checkout"… and are never indexed. */
function routeNow() {
  const h = (location.hash || "").slice(1);
  if (h && h !== "main") return h;
  return SEO.route(location.pathname) || "notfound";
}
function go(r) {
  const u = SEO.href(r);
  if (location.pathname + location.hash === u) { render(); return; }
  pos[route] = scrollY; history.pushState(null, "", u); hist.push(r); closeAll(); render();
}
const pageOk = r => !!SEO.path(r) && (!r.startsWith("p-") || !!byId(r.slice(2)));
function setMeta(r) {
  const ok = pageOk(r), m = SEO.meta(ok ? r : "notfound", byId), canon = ok ? SEO.path(r) : null;
  const set = (sel, attr, val, make) => { let el = document.head.querySelector(sel); if (!el && make) { el = document.createElement(make[0]); Object.entries(make[1]).forEach(([k, v]) => el.setAttribute(k, v)); document.head.appendChild(el); } if (el) el.setAttribute(attr, val); };
  set('meta[name="description"]', "content", m.d, ["meta", { name: "description" }]);
  set('meta[property="og:title"]', "content", m.t); set('meta[name="twitter:title"]', "content", m.t);
  set('meta[property="og:description"]', "content", m.d); set('meta[name="twitter:description"]', "content", m.d);
  set('meta[name="robots"]', "content", canon ? SEO.robots(r) : "noindex, follow", ["meta", { name: "robots" }]);
  if (canon) { set('link[rel="canonical"]', "href", SEO.abs(canon), ["link", { rel: "canonical" }]); set('meta[property="og:url"]', "content", SEO.abs(canon)); }
  setLD(canon ? SEO.graph(r, byId, r.startsWith("p-") ? byId(r.slice(2)).avail : null) : null);
  return ok ? m.t : "";
}
function render() {
  let h = routeNow();
  /* old "#p-…" / "#visit" links: move to the page's real address */
  if (location.hash && SEO.path(h)) history.replaceState(null, "", SEO.path(h));
  const prev = route; route = h; setLD(null);
  let html, title = "";
  if (h === "home") html = pHome();
  else if (h === "shop") { html = pShop(); }
  else if (h === "senegalese") { html = pShop(null, false, "senegalese"); }
  else if (h === "search" && !Q) { html = pShop(); }
  else if (h === "search") { html = pShop(null, true); title = `Search: ${Q} | Juntu African Market`; }
  else if (h === "juntu-collection") { html = pCollection(); }
  else if (h.startsWith("shop-") && CATS.some(c => c.id === h.slice(5))) { html = pShop(h.slice(5)); }
  else if (h.startsWith("p-")) { html = pProduct(h.slice(2)); }
  else if (h === "cart") { html = pCart(); title = "Cart | Juntu African Market"; }
  else if (h === "checkout") { html = pCheckout(); title = "Checkout | Juntu African Market"; }
  else if (h.startsWith("order-success")) { S.cart = []; save(); html = pPaid(); title = "Thank you | Juntu African Market"; }
  else if (h.startsWith("order-")) { html = pOrder(h.slice(6)); title = "Order confirmation | Juntu African Market"; }
  else if (h === "account") html = pAccount();
  else if (h === "track" || h.startsWith("track?")) { html = pTrack(); title = "Track your order | Juntu African Market"; }
  else if (h === "pickup") { html = pPickup(); }
  else if (h === "visit") { html = pVisit(); }
  else if (h === "about") { html = pAbout(); }
  else if (h === "fresh-halal") html = pFresh();
  else if (pages[h]) html = pages[h]();
  else html = notFound();
  const mt = setMeta(h);
  document.title = title || mt || "Juntu African Market";
  track.page(h);
  $("#main").innerHTML = L$(html);
  tourInit();
  renderHeader();
  if (prev !== h) {
    sg.classList.remove("on"); qi.setAttribute("aria-expanded", "false");
    if (backNav && pos[h] != null) { const y = pos[h]; requestAnimationFrame(() => scrollTo(0, y)); }
    else window.scrollTo(0, 0);
    backNav = false;
    $("#main").focus({ preventScroll: true });
  }
}

/* ---------- search box ---------- */
const POPULAR = ["palm oil", "thiakry", "baobab", "fufu", "sardines", "corned beef", "honey beans", "noflaye"];
function runSearch(v) { Q = v; qi.value = v; F = { brands: [], min: "", max: "", sort: "featured" }; sg.classList.remove("on"); qi.blur(); if (route === "search") render(); else go("search"); }
const qi = $("#q"), sg = $("#sugg");
let sIdx = -1;
function suggest() {
  const v = qi.value.trim();
  if (v.length < 2) {
    sIdx = -1;
    sg.innerHTML = `<div class="sg-h">Popular searches</div><div class="popq">${POPULAR.map(t => `<button type="button" data-act="q" data-q="${esc(t)}">${esc(t)}</button>`).join("")}</div>
      <div class="sg-h">Departments</div>${deptLive().slice(0, 4).map((d, i) => `<a href="${d.href}" role="option" id="sgd${i}"><img src="${d.img}" alt="" width="46" height="46" style="border-radius:50%;object-fit:cover"><span><span class="sn">${esc(d.name)}</span><span class="sc">${inCat(d.cat).length} products</span></span></a>`).join("")}`;
    sg.classList.add("on"); qi.setAttribute("aria-expanded", "true"); return;
  }
  const r = search(v).slice(0, 6);
  sIdx = -1;
  sg.innerHTML = L$(r.length ? r.map((p, i) => `<a href="#p-${p.id}" role="option" id="sg${i}"><img src="${imgS(p)}" alt="" width="46" height="46"><span><span class="sn">${esc(p.name)}</span><span class="sc">${esc(catName(p.cats[0]))}${p.size ? " · " + esc(p.size) : ""}</span></span><span class="sp">${pmoney(p)}</span></a>`).join("") + `<a class="all" href="#search" data-act="see-all">See all results for “${esc(v)}”</a>`
    : `<div class="none">No matches for “${esc(v)}”. Try another spelling or a local name:</div><div class="popq">${POPULAR.map(t => `<button type="button" data-act="q" data-q="${esc(t)}">${esc(t)}</button>`).join("")}</div>`);
  sg.classList.add("on"); qi.setAttribute("aria-expanded", "true");
}
qi.addEventListener("input", suggest);
qi.addEventListener("focus", suggest);
qi.addEventListener("keydown", e => {
  const a = $$("a", sg);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!a.length) return; e.preventDefault();
    sIdx = (sIdx + (e.key === "ArrowDown" ? 1 : -1) + a.length) % a.length;
    a.forEach((x, i) => x.classList.toggle("act", i === sIdx)); qi.setAttribute("aria-activedescendant", a[sIdx].id || "");
  } else if (e.key === "Enter" && sIdx > -1 && a[sIdx]) { e.preventDefault(); a[sIdx].click(); }
  else if (e.key === "Escape") { e.stopPropagation(); sg.classList.remove("on"); qi.setAttribute("aria-expanded", "false"); }
});
$("#sform").addEventListener("submit", e => {
  e.preventDefault(); const v = qi.value.trim(); if (!v) return; runSearch(v);
});
document.addEventListener("click", e => { if (!e.target.closest(".search")) sg.classList.remove("on"); });
sg.addEventListener("click", e => {
  const a = e.target.closest("a"); if (!a) return;
  if (a.dataset.act === "see-all") { e.preventDefault(); Q = qi.value.trim(); F = { brands: [], min: "", max: "", sort: "featured" }; if (route === "search") render(); else go("search"); }
  sg.classList.remove("on");
});

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]"); if (!t) return;
  const a = t.dataset.act, id = t.dataset.id;
  if (t.dataset.blocked) { e.preventDefault(); toast(conflicts().length ? "Resolve the pickup-only items first" : STRIPE() ? "Online shipping opens soon. Choose store pickup or call us." : "Enter a ZIP code to estimate shipping"); return; }
  switch (a) {
    case "zipgo": setZip(t.closest("[data-zipbox]")); break;
    case "add": add(id); break;
    case "q": e.preventDefault(); runSearch(t.dataset.q); break;
    case "lb-open": lbOpen(+t.dataset.i); break;
    case "tour-play": { const v = document.getElementById("tourv"); if (v) tourPlay(v); break; }
    case "tour-snd": { const v = document.getElementById("tourv"); if (v) { v.muted = !v.muted; if (!v.muted) v.play().catch(() => {}); t.setAttribute("aria-pressed", String(!v.muted)); t.querySelector("span").textContent = v.muted ? "Sound on" : "Sound off"; } break; }
    case "lb-close": lbClose(); break;
    case "lb-prev": lbGo(-1); break;
    case "lb-next": lbGo(1); break;
    case "tab": featTab = t.dataset.k; $$(".tabs [data-act=tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.k === featTab)); $("#featgrid").innerHTML = grid(featList(), "g6"); break;
    case "inc": setQty(id, qty(id) + 1); break;
    case "dec": setQty(id, qty(id) - 1); break;
    case "rm": { const p = byId(id); setQty(id, 0); if ($("#modal").classList.contains("on")) closeAll(); if (p) toast(`Removed ${p.name}`, "Undo", () => add(id, 1, true)); break; }
    case "rm-conflicts": conflicts().forEach(l => setQty(l.id, 0)); break;
    case "open-cart": openCart(); break;
    case "close": closeAll(); break;
    case "close-nav": closeAll(); break;
    case "fulfil": fulfilModal(); break;
    case "set-mode": if (route === "checkout") syncForm(); S.mode = t.dataset.m; save(); renderHeader(); if ($("#modal").classList.contains("on")) { if (conflicts().length === 0 && $("#mbox h2")?.textContent.includes("pickup-only")) closeAll(); else fulfilModal(); } if ($("#drawer").classList.contains("on")) renderDrawer(); if (["cart", "checkout"].includes(route)) render(); break;
    case "shop-pickup": S.mode = "pickup"; save(); go("shop"); renderHeader(); toast("Store pickup selected — free at our Memphis store"); break;
    case "rate": S.rate = t.value; save(); if ($("#drawer").classList.contains("on")) renderDrawer(); if (["cart", "checkout"].includes(route)) { const y = scrollY; render(); scrollTo(0, y); } break;
    case "mega": { const m = $("#mega"); const on = !m.classList.contains("on"); m.classList.toggle("on", on); t.setAttribute("aria-expanded", on); break; }
    case "demo-info": modal(`<h2 id="mtitle">About this preview</h2><p>This is a private demonstration of the Juntu African Market online store, prepared by Dalal Technologies.</p><ul><li>Prices shown are provisional and for preview only.</li><li>Shipping amounts are illustrative estimates, not carrier quotes. Shipping rules, fees and delivery areas await the owner’s confirmation.</li><li>Checkout is simulated: no payment is taken and no card details are collected.</li><li>Stock levels are not yet connected.</li><li>Store photos are of the real Juntu African Market at 3826 E Shelby Dr.</li></ul><p>At launch, card payments run through Stripe and orders ship with FedEx from Memphis.</p>`); break;
    case "focus-search": window.scrollTo(0, 0); qi.focus(); suggest(); break;
    case "fcat": { const v = t.value; F.brands = []; go(v ? (v === "juntu" ? "juntu-collection" : "shop-" + v) : "shop"); break; }
    case "fbrand": F.brands = t.checked ? [...F.brands, t.value] : F.brands.filter(b => b !== t.value); keepFilters(); break;
    case "unbrand": F.brands = F.brands.filter(b => b !== t.dataset.b); render(); break;
    case "unprice": F.min = F.max = ""; render(); break;
    case "clear-f": F = { brands: [], min: "", max: "", sort: "featured" }; keepFilters(); break;
    case "open-f": $("#filters").classList.add("on"); break;
    case "zoom": { const r = t.getBoundingClientRect(); const img = t.querySelector("img"); if (img.dataset.zoom && !img.dataset.zoomed) { img.src = img.dataset.zoom; img.dataset.zoomed = "1"; } img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; t.classList.toggle("z"); t.setAttribute("aria-label", t.classList.contains("z") ? "Zoom out" : "Zoom product photo"); break; }
    case "pview": { const img = $("#pdpimg"), z = img.closest(".zoom"); z.classList.remove("z"); z.setAttribute("aria-label", "Zoom product photo"); img.src = t.dataset.src; delete img.dataset.zoomed; if (t.dataset.z) img.dataset.zoom = t.dataset.z; else delete img.dataset.zoom; $$("[data-act=pview]").forEach(b => { b.classList.toggle("on", b === t); b.setAttribute("aria-pressed", b === t); }); break; }
    case "pq-": case "pq+": { const o = $("#pq"); o.textContent = Math.max(1, Math.min(99, +o.textContent + (a === "pq+" ? 1 : -1))); break; }
    case "add-n": add(id, +$("#pq").textContent); break;
    case "buy-now": { const p = byId(id); if (!priced(p)) { toast(soldOut(p) ? "Sold out for now. Call us to check when it is back." : (p.call ? "Call the store to order this item." : "Price coming soon. Call us to order this item.")); break; } setQty(id, Math.max(qty(id), +$("#pq").textContent)); if (S.mode === "ship" && !p.ship) { pickupOnlyNotice(p); break; } co.step = 1; go("checkout"); break; }
    case "testdata": co.d = { ...TEST, zip: S.mode === "ship" ? (S.zip || TEST.zip) : TEST.zip }; if (S.mode === "ship") { S.zip = co.d.zip; save(); } render(); break;
    case "co-back": co.step = 1; render(); break;
    case "place": placeOrder(); break;
    case "pay": payWithStripe(t); break;
    case "reorder": { const o = S.orders.find(x => x.n === t.dataset.n); if (o) { o.items.forEach(i => byId(i.id) && setQty(i.id, qty(i.id) + i.qty)); toast("Added your previous order to the cart", "View cart", openCart); } break; }
    case "signin": modal(`<h2 id="mtitle">Customer accounts</h2><p>No account or password needed: you check out as a guest and track orders with your order number and email.</p><p>In this preview, your test orders are kept on this device so you can try <b>Buy again</b>.</p>`); break;
  }
});
function keepFilters() { const y = scrollY; const open = $("#filters")?.classList.contains("on"); render(); if (open) $("#filters").classList.add("on"); scrollTo(0, y); }
document.addEventListener("change", e => {
  if (e.target.dataset.act === "sort") { F.sort = e.target.value; keepFilters(); }
});
document.addEventListener("input", e => {
  if (e.target.dataset.act === "cozip") { const v = e.target.value.replace(/\D/g, "").slice(0, 5); e.target.value = v; co.d.zip = v; if (v.length === 5 && zone(v)) { S.zip = v; save(); syncForm(); const y = scrollY; render(); scrollTo(0, y); $("#co-zip")?.focus(); } }
});
function syncForm() { const f = $("#coform"); if (f) $$("input[name]", f).forEach(i => { if (!i.name.startsWith("rate") && i.name !== "pay") co.d[i.name] = i.value.trim(); }); }
document.addEventListener("submit", e => {
  const f = e.target;
  if (f.dataset.form === "zip") {
    e.preventDefault(); const v = $("input", f).value.trim(); const er = f.nextElementSibling;
    if (!zone(v)) { if (er) er.textContent = "Enter a valid 5-digit U.S. ZIP code."; $("input", f).setAttribute("aria-invalid", "true"); return; }
    S.zip = v; S.mode = "ship"; save(); renderHeader();
    if ($("#modal").classList.contains("on")) { closeAll(); toast(`Shipping to ZIP ${v}`); }
    if ($("#drawer").classList.contains("on")) renderDrawer();
    if (["cart", "checkout"].includes(route)) render();
  } else if (f.dataset.form === "price") {
    e.preventDefault(); F.min = $("#pmin").value.replace(/[^\d.]/g, ""); F.max = $("#pmax").value.replace(/[^\d.]/g, ""); keepFilters();
  } else if (f.id === "coform") {
    e.preventDefault(); syncForm();
    const d = co.d, need = ["email", "phone", "first", "last"].concat(S.mode === "ship" && !STRIPE() ? ["a1", "city", "st", "zip"] : []);
    let bad = null;
    $$(".err", f).forEach(x => { if (x.id?.startsWith("e-")) x.textContent = ""; });
    $$("input", f).forEach(i => i.removeAttribute("aria-invalid"));
    const msg = { email: "Enter a valid email address.", phone: "Enter a phone number so we can send order updates.", first: "Enter your first name.", last: "Enter your last name.", a1: "Enter your street address.", city: "Enter your city.", st: "Enter a 2-letter state code.", zip: "Enter a valid 5-digit ZIP code." };
    for (const k of need) {
      const v = d[k] || ""; let ok = !!v;
      if (k === "email") ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
      if (k === "phone") ok = v.replace(/\D/g, "").length >= 10;
      if (k === "st") ok = /^[A-Za-z]{2}$/.test(v);
      if (k === "zip") ok = !!zone(v);
      if (!ok) { $("#e-" + k).textContent = msg[k]; $("#co-" + k).setAttribute("aria-invalid", "true"); bad = bad || k; }
    }
    if (bad) { $("#co-" + bad).focus(); return; }
    if (S.mode === "ship" && !STRIPE()) { S.zip = d.zip; save(); if (shipCost() == null) return; }
    if (S.mode === "ship" && STRIPE() && !rates()) return;
    if (conflicts().length) return;
    co.step = 2; render(); window.scrollTo(0, 0);
  } else if (f.id === "trackform" && /^JM-\d{6}-/.test($("#tn").value.trim().toUpperCase())) {
    e.preventDefault(); const n = $("#tn").value.trim().toUpperCase(), em = $("#te").value.trim().toLowerCase(), res = $("#trackres");
    if (!em) { res.innerHTML = `<p class="err">Enter the email you used at checkout.</p>`; return; }
    res.innerHTML = `<p class="note">Looking up your order…</p>`;
    fetch(`/api/order?no=${encodeURIComponent(n)}&email=${encodeURIComponent(em)}`, { cache: "no-store" })
      .then(r => r.json().then(j => ({ ok: r.ok, j }))).then(({ ok, j }) => {
        if (!ok || !j.order) { res.innerHTML = `<p class="err">We couldn’t find an order with that number and email. Check your receipt email, or ${callLine()}.</p>`; return; }
        const o = j.order;
        res.innerHTML = `<div class="card-box"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(o.no)}</b><span style="color:var(--mut)">${new Date(o.created).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ${o.mode === "pickup" ? "Store pickup" : "Shipping" + (o.city ? " to " + esc(o.city) : "")}</span></div>${o.items.length ? `<p style="margin:6px 0 0">${o.items.map(esc).join("<br>")}</p>` : ""}${liveStatus(o)}</div>`;
      }).catch(() => { res.innerHTML = `<p class="err">We couldn’t reach the order system. Check your connection and try again, or ${callLine()}.</p>`; });
  } else if (f.id === "trackform") {
    e.preventDefault(); const n = $("#tn").value.trim().toUpperCase(), em = $("#te").value.trim().toLowerCase();
    const o = S.orders.find(x => x.n === n && (x.email || "").toLowerCase() === em);
    $("#trackres").innerHTML = o ? `<div class="card-box"><b>${esc(o.n)}</b> <span class="testtag" style="margin-left:6px">Test</span><p style="margin:6px 0 0">${o.mode === "pickup" ? "Store pickup" : "Shipping to " + esc(o.to)}</p>${statusList(o)}<p class="note">${o.mode === "pickup" ? "We’ll message you as soon as the store marks your order ready." : "Tracking appears here once your package ships."}</p></div>`
      : `<p class="err">We couldn’t find an order with that number and email. Check your confirmation email, or call <a href="tel:${STORE.tel1}">${STORE.tel1d}</a>.</p>`;
  }
});
function setZip(box) {
  if (!box) return;
  const inp = $("input", box), v = inp.value.trim(), er = box.nextElementSibling;
  if (!zone(v)) { if (er) er.textContent = "Enter a valid 5-digit U.S. ZIP code."; inp.setAttribute("aria-invalid", "true"); inp.focus(); return; }
  if (route === "checkout" && typeof syncForm === "function") syncForm();
  S.zip = v; S.mode = "ship"; save(); renderHeader();
  if ($("#drawer").classList.contains("on")) renderDrawer();
  if (["cart", "checkout"].includes(route)) { const y = scrollY; render(); scrollTo(0, y); }
}
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.closest?.("[data-zipbox] input")) { e.preventDefault(); setZip(e.target.closest("[data-zipbox]")); return; }
  if (!$("#lb").hidden) { if (e.key === "ArrowLeft") lbGo(-1); else if (e.key === "ArrowRight") lbGo(1); else if (e.key === "Tab") { const f = $$("#lb button"); const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } }
  if (e.key === "Escape") closeAll();
});
$("#scrim").addEventListener("click", closeAll);
document.addEventListener("mousemove", e => { const z = e.target.closest?.(".zoom.z"); if (!z) return; const r = z.getBoundingClientRect(); z.querySelector("img").style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; });
document.addEventListener("click", e => { if (!e.target.closest("#mega,[data-act=mega]")) { $("#mega").classList.remove("on"); $("[data-act=mega]")?.setAttribute("aria-expanded", "false"); } });
/* ---------- photo lightbox ---------- */
let lbI = 0, lbFrom = null;
function lbShow() { const ph = PHOTOS[lbI]; $("#lbimg").src = ph.src; $("#lbimg").alt = ph.alt; $("#lbcap").textContent = `${ph.cap} · ${lbI + 1} of ${PHOTOS.length}`; }
function lbOpen(i) { lbFrom = document.activeElement; lbI = i || 0; lbShow(); $("#lb").hidden = false; document.documentElement.classList.add("lock"); setTimeout(() => $(".lb-x").focus(), 20); }
function lbClose(silent) { const lb = $("#lb"); if (!lb || lb.hidden) return; lb.hidden = true; document.documentElement.classList.remove("lock"); if (!silent) lbFrom?.focus?.(); }
function lbGo(d) { lbI = (lbI + d + PHOTOS.length) % PHOTOS.length; lbShow(); }
$("#lb").addEventListener("click", e => { if (e.target.id === "lb" || e.target.tagName === "FIGURE") lbClose(); });
let tx = null;
$("#lb").addEventListener("touchstart", e => { tx = e.touches[0].clientX; }, { passive: true });
$("#lb").addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) lbGo(dx < 0 ? 1 : -1); tx = null; });

/* ---------- history: restore scroll when returning to a shopping screen ---------- */
const hist = [], pos = {};
let backNav = false;
/* Clicks on our own page links open the page inside the shop (no reload); the address is a real page. */
document.addEventListener("click", e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest("a[href]"); if (!a || a.target || a.hasAttribute("download")) return;
  const u = new URL(a.getAttribute("href"), location.href);
  if (u.origin !== location.origin) return;
  const r = (u.hash && u.hash !== "#main") ? (u.pathname === "/" ? u.hash.slice(1) : null) : SEO.route(u.pathname);
  if (!r) return;
  e.preventDefault(); go(r);
});
window.addEventListener("popstate", () => {
  const to = routeNow();
  pos[route] = scrollY;
  backNav = hist.length > 1 && hist[hist.length - 2] === to;
  if (backNav) hist.pop(); else hist.push(to);
  closeAll(); render();
});
window.addEventListener("hashchange", e => {
  const from = route, to = routeNow();
  pos[from] = scrollY;
  backNav = hist.length > 1 && hist[hist.length - 2] === to;
  if (backNav) hist.pop(); else hist.push(to);
  closeAll(); render();
});
window.addEventListener("storage", e => { if (e.key === KEY) { try { Object.assign(S, JSON.parse(e.newValue || "{}")); } catch (x) {} render(); } });
$(".skip").addEventListener("click", e => { e.preventDefault(); $("#main").focus(); $("#main").scrollIntoView(); });
$("#yr").textContent = new Date().getFullYear();
hist.push(routeNow());
if (DEMO) $(".demo-pill").hidden = false;
if (!SHIP_ON) $(".ann-ship")?.remove();
/* Keep anchor jumps clear of the sticky header, and use a shorter search placeholder on phones. */
const mqS = matchMedia("(max-width:980px)");
function syncLayout() {
  document.documentElement.style.setProperty("--hdr", $("#hdr").offsetHeight + "px");
  qi.placeholder = mqS.matches ? qi.dataset.phShort : qi.dataset.phLong;
}
syncLayout(); addEventListener("resize", syncLayout);
/* Compact sticky header once the shopper scrolls. Hysteresis (on past 140px, off under 24px) is wider than
   the height the header loses, so the swap can never flicker back and forth. */
const hdr = $("#hdr");
let hdrSm = false;
function syncHdr() {
  const want = hdrSm ? scrollY > 24 : scrollY > 140;
  if (want === hdrSm) return;
  hdrSm = want; hdr.classList.toggle("sm", want);
  requestAnimationFrame(syncLayout);
}
window.addEventListener("scroll", syncHdr, { passive: true }); syncHdr();
let wide;
function syncFooter() { const w = innerWidth > 760; if (w !== wide) { wide = w; $$(".fd").forEach(d => d.open = w); } }
syncFooter(); window.addEventListener("resize", syncFooter);
$$(".fd summary").forEach(su => su.addEventListener("click", e => { if (innerWidth > 760) e.preventDefault(); }));

render();

/* Owner availability settings (Available / Subject to availability / Sold out). Until they load, or if the
   service is unreachable, every priced product shows "Subject to availability". */
const applyAvail = map => { for (const p of ALL) { const a = map[p.id]; p.avail = a ? a.status : "ask"; } };
applyAvail({});
fetch("/api/availability", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => { if (j && j.map) { applyAvail(j.map); S.cart = S.cart.filter(l => !soldOut(byId(l.id))); save(); render(); renderHeader(); } }).catch(() => {});

window.__juntu = { S, ALL, get P() { return P; }, search, rates, zone, okList, rebuild, render };
}
