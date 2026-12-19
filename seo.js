/* Juntu African Market — search engine setup shared by the storefront (app.js) and the page builder
   (tools/seo_build.mjs), so every page has the same address, title, description and structured data
   whether it is opened directly, crawled, or reached by clicking inside the shop. Dalal Technologies.

   Nothing here invents facts: prices, sizes and brands come from the catalog; the address and phone come
   from config.js; availability is only stated when the owner has set it on her stock page. */
(function (W) {
  const CFG = W.JUNTU_CONFIG || {}, C = CFG.store || {};
  const CATS = W.JUNTU_CATS || [];

  /* ---------- addresses ---------- */
  /* Category pages: department id -> URL slug (words people search for). */
  const CAT_SLUG = {
    juntu: "juntu-signature-collection", "rice-grains": "rice-grains-flours", "oils-seasonings": "oils-seasonings",
    pantry: "african-pantry", african: "african-groceries", caribbean: "caribbean-groceries",
    drinks: "beverages", wellness: "health-wellness", home: "kitchen-home"
  };
  const PAGE_PATH = {
    home: "/", shop: "/shop/", senegalese: "/senegalese-groceries/",
    about: "/about/", visit: "/visit-our-store/", pickup: "/local-pickup/", "shipping-info": "/shipping/",
    returns: "/returns/", contact: "/contact/", faq: "/faq/", privacy: "/privacy/", terms: "/terms/",
    "fresh-halal": "/halal-meat-fresh-produce/"
  };
  const catRoute = c => c === "juntu" ? "juntu-collection" : "shop-" + c;
  /* route key (as used by app.js) -> path. Returns null for routes that are not pages of their own. */
  function path(r) {
    if (!r) return "/";
    if (PAGE_PATH[r]) return PAGE_PATH[r];
    if (r === "juntu-collection") return "/shop/" + CAT_SLUG.juntu + "/";
    if (r.startsWith("shop-") && CAT_SLUG[r.slice(5)]) return "/shop/" + CAT_SLUG[r.slice(5)] + "/";
    if (r.startsWith("p-")) return "/products/" + encodeURIComponent(r.slice(2)) + "/";
    return null;
  }
  /* path -> route key, or null when the path is not one of ours */
  const SLUG_CAT = Object.fromEntries(Object.entries(CAT_SLUG).map(([k, v]) => [v, k]));
  const PATH_PAGE = Object.fromEntries(Object.entries(PAGE_PATH).map(([k, v]) => [v, k]));
  function route(p) {
    p = (p || "/").replace(/\/index\.html$/, "/").replace(/\/?$/, "/");
    if (PATH_PAGE[p]) return PATH_PAGE[p];
    let m = p.match(/^\/shop\/([a-z0-9-]+)\/$/);
    if (m && SLUG_CAT[m[1]]) return catRoute(SLUG_CAT[m[1]]);
    m = p.match(/^\/products\/([^/]+)\/$/);
    if (m) return "p-" + decodeURIComponent(m[1]);
    if (p === "/about/") return "about";
    return null;
  }
  /* "#visit" style links -> real addresses; anything that is not a page (cart, checkout, search,
     order tracking) stays on the home page as "/#cart". */
  const href = r => path(r) || "/#" + r;
  const fixLinks = html => String(html).replace(/href="#([^"]*)"/g, (all, r) => r && r !== "main" ? `href="${href(r)}"` : all);

  /* ---------- site address ---------- */
  const base = () => String(CFG.siteUrl || W.JUNTU_SITE_URL || (W.location && W.location.origin) || "").replace(/\/$/, "");
  const abs = p => /^https?:/.test(p) ? p : base() + "/" + String(p).replace(/^\//, "");

  /* ---------- words ---------- */
  const NAME = C.name || "Juntu African Market";
  const ADDR = `${C.street}, ${C.city}, ${C.regionCode} ${C.zip}`;
  const PHONE = C.phoneDisplay || "";
  /* Memphis-area communities within a short drive of 3826 E Shelby Dr (service area for pickup). */
  const AREA = ["Memphis", "Hickory Hill", "Southaven", "Olive Branch", "Horn Lake", "Germantown", "Collierville", "Bartlett", "Cordova", "Whitehaven"];
  const AREA_ST = { Southaven: "MS", "Olive Branch": "MS", "Horn Lake": "MS" };

  const CAT_TEXT = {
    juntu: { t: "Juntu Signature Collection: Red Palm Oil, Baobab, Thiakry", d: "Juntu-label West African staples packed in Memphis: red palm oil, baobab powder (bouye), thiakry (dégué), arraw millet and peanut powder (noflaye). Shipped across the U.S.", i: "Our own Juntu label: traditional Senegalese and West African ingredients such as red palm oil, baobab powder (bouye / pain de singe), thiakry (dégué), arraw and peanut powder (noflaye)." },
    "rice-grains": { t: "African Rice, Fufu Flour, Garri & Couscous Online", d: "Shop rice, millet, fufu flour, garri, semolina, attiéké and couscous (thiéré) for West African cooking. Free pickup in Memphis, TN, or FedEx shipping nationwide.", i: "Rice, millet, fufu and plantain flours, garri, semolina and couscous for jollof, thiéboudienne, fufu, eba and lakh." },
    "oils-seasonings": { t: "African Seasonings, Palm Oil & Bouillon Online", d: "Red palm oil, bouillon cubes, spices and seasonings for West African and Senegalese cooking: assaisonnements, huile de palme and more. Memphis pickup or U.S. shipping.", i: "Cooking oils, bouillon, spices and seasonings (assaisonnements) for Senegalese and West African sauces, stews and soups." },
    pantry: { t: "African Pantry Staples: Milk, Sardines, Canned Goods", d: "Evaporated and powdered milk, sardines, mackerel, corned beef, tomato paste and pantry basics from Africa and the Caribbean. Order online from Juntu African Market, Memphis.", i: "Cupboard staples: evaporated and powdered milk, canned fish, corned beef, tomato paste, spreads and breakfast favorites." },
    african: { t: "West African Groceries Online | Senegalese & Nigerian Foods", d: "Authentic West African groceries online: Senegalese, Nigerian, Ghanaian and Malian staples, grains, oils and seasonings. Shipped from Memphis across the U.S. or free pickup.", i: "Groceries from home: traditional grains, cooking oils, seasonings, drinks and pantry ingredients from across West Africa." },
    caribbean: { t: "Caribbean Groceries Online in Memphis, TN", d: "Caribbean pantry favorites at Juntu African Market: corned beef, canned goods and staples. Shop online with free Memphis pickup or FedEx shipping to most U.S. addresses.", i: "Caribbean pantry favorites from our Memphis shelves." },
    drinks: { t: "African Drinks & Beverages: Bissap, Juices, Malt", d: "African and Caribbean beverages, drink concentrates and bissap (hibiscus) favorites from Juntu African Market in Memphis. Order online for pickup or shipping.", i: "Drinks and drink mixes from home, including hibiscus (bissap) and fruit concentrates." },
    home: { t: "African Kitchenware: Attaya Teapots, Marmites, Trays | Juntu Market", d: "Senegalese and West African kitchen and home goods: attaya teapots and glasses, cast aluminum marmites, serving trays, leket, layou, satala and more. Memphis pickup or U.S. shipping.", i: "Kitchen and home essentials from home: attaya teapots and glasses, marmites and pots, serving trays, leket (calabash), layou (sieve), satala and household supplies." },
    wellness: { t: "Health, Beauty & Home Products | Juntu African Market", d: "Everyday health, beauty and home products from Juntu African Market in Memphis, TN. Order online for free store pickup or shipping to most U.S. addresses.", i: "Everyday beauty, health and home products from our shelves." }
  };
  const PAGES = {
    home: { t: "Juntu African Market | African Grocery Store in Memphis, TN", d: `West African, Senegalese and Caribbean groceries from home, packed in Memphis. Shop online for FedEx shipping across the U.S. or free pickup at ${C.street}, Memphis.` },
    shop: { t: "Shop African & Caribbean Groceries Online | Juntu Market", d: "Browse West African, Senegalese and Caribbean groceries: rice, fufu, palm oil, seasonings, drinks and Juntu-label products. Free Memphis pickup or nationwide shipping." },
    senegalese: { t: "Senegalese Groceries Online: Thiakry, Bouye, Arraw, Couscous", d: "Senegalese food products shipped from Memphis: thiakry (dégué), baobab powder (bouye), arraw, noflaye, couscous (thiéré), netetou and more. Free pickup in Memphis, TN." },
    about: { t: "About Juntu African Market | African Grocery in Memphis", d: `Juntu African Market is an African and Caribbean grocery store at ${C.street} in Memphis, TN, shipping groceries from home to customers across the United States.` },
    visit: { t: `Visit Our Store | Juntu African Market, ${C.street}, Memphis`, d: `Visit Juntu African Market at ${ADDR}. Halal meat, fresh vegetables and African and Caribbean groceries. Call ${PHONE} or get directions.` },
    pickup: { t: "Free Local Pickup in Memphis | Juntu African Market", d: `Order African groceries online and pick them up free at ${C.street}, Memphis, TN. Convenient for Hickory Hill, Southaven, Olive Branch, Germantown and Collierville.` },
    "shipping-info": { t: "Shipping African Groceries Nationwide | Juntu Market", d: "Flat-rate FedEx shipping from Memphis to most U.S. addresses, priced by package weight and distance. See the shipping price in your cart before you pay." },
    returns: { t: "Returns & Refunds | Juntu African Market", d: "Returns and refunds for orders from Juntu African Market in Memphis, TN. Contact the store with your order number for help with an order." },
    contact: { t: "Contact Juntu African Market | Memphis, TN", d: `Call Juntu African Market at ${PHONE} or visit ${ADDR}. Questions about products, orders, pickup or shipping.` },
    faq: { t: "FAQ: Shipping, Pickup & Orders | Juntu African Market", d: "Answers about shipping with FedEx from Memphis, free store pickup, order tracking and the Juntu Signature Collection." },
    privacy: { t: "Privacy Policy | Juntu African Market", d: "How Juntu African Market uses the contact details you give when you order online." },
    terms: { t: "Terms & Conditions | Juntu African Market", d: "Terms and conditions for shopping online with Juntu African Market, Memphis, TN." },
    "fresh-halal": { t: "Halal Meat, Fish & Fresh Produce in Memphis | Juntu Market", d: `Halal beef, lamb, goat and chicken, fish and fresh vegetables at Juntu African Market, ${ADDR}. Call to check today's selection.` }
  };
  /* Policy pages stay out of search results until the owner approves their wording (config.seo.policiesApproved). */
  const DRAFT_PAGES = new Set(["returns", "privacy", "terms"]);

  const clip = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/[\s,;:–-]+\S*$/, "") + "…";
  const money = n => "$" + (Math.round(n * 100) / 100).toFixed(2);
  const catName = id => (CATS.find(c => c.id === id) || {}).name || "";
  const brandOf = p => p.brand && !/^market pack$/i.test(p.brand) ? p.brand : "";
  const aliasOf = p => p.aka || ((p.tags || []).find(t => /[éèêàçôûï]|^(bouye|dégué|degue|noflaye|thiéré|thiere|zomi|bissap)$/i.test(t)) || "");

  function productMeta(p) {
    const size = p.size ? ` ${p.size}` : "";
    let t = `${p.name}${size} | Juntu African Market`;
    if (t.length > 65) t = `${p.name}${size} | Juntu Market`;
    if (t.length > 65) t = clip(`${p.name}${size}`, 52) + " | Juntu Market";
    const a = aliasOf(p), b = brandOf(p);
    const head = `Buy ${b && !p.name.startsWith(b) ? b + " " : ""}${p.name}${size}${a && !p.name.toLowerCase().includes(a.toLowerCase()) ? ` (${a})` : ""}${p.call ? " — call to order" : ` for ${money(p.price)}`} at Juntu African Market, Memphis.`;
    const tails = [" Ships with FedEx to most U.S. addresses, or pick up free in store.", " FedEx shipping across the U.S. or free pickup.", " Ships across the U.S."];
    const d = head + (tails.find(x => (head + x).length <= 160) || "");
    return { t, d: clip(d, 165) };
  }
  function meta(r, Pfind) {
    if (r && r.startsWith("p-")) { const p = Pfind && Pfind(r.slice(2)); if (p) return productMeta(p); }
    if (r === "juntu-collection") return { t: CAT_TEXT.juntu.t, d: CAT_TEXT.juntu.d };
    if (r && r.startsWith("shop-") && CAT_TEXT[r.slice(5)]) return { t: CAT_TEXT[r.slice(5)].t, d: CAT_TEXT[r.slice(5)].d };
    return PAGES[r] || { t: "Juntu African Market | African & Caribbean Groceries, Memphis", d: PAGES.home.d };
  }
  const robots = r => {
    if (!W.JUNTU_INDEXABLE) return "noindex, nofollow";
    if (DRAFT_PAGES.has(r) && !(CFG.seo && CFG.seo.policiesApproved)) return "noindex, follow";
    return "index, follow, max-image-preview:large";
  };

  /* Senegalese landing page: products whose name or search names are Senegalese staples. */
  const SN = /thiakry|d[ée]gu[ée]|bouye|baobab|arraw|noflaye|thi[ée]r[ée]|couscous|netetou|n[ée]t[ée]tou|bissap|hibiscus|jumbo|adja|ditakh|madd|kinkeliba|sow|lakh|soungouf|cherey|araw|tamarin|bouy|pain de singe|guedj|yeet|sali|corossol/i;
  const isSenegalese = p => SN.test([p.name, ...(p.tags || []), p.aka || ""].join(" "));

  /* ---------- images ---------- */
  /* Only real photographs go to Google as product images (structured data, Merchant feed, sitemap, link
     previews). Not sent: designed "photo coming soon" cards, and the ChatGPT pack mockups of the Juntu label
     (docs/image-register.csv) — for those, the owner's real photo of the product ("inside") is used if there
     is one. Replace a mockup with a real pack photo and remove its name here. */
  const MOCKUP = new Set(["juntu-palm-oil-gallon-pack", "juntu-palm-oil-half-gallon-pack", "juntu-baobab-powder-v2", "juntu-thiakry-pack", "juntu-arraw-pack-v2"]);
  const notReal = p => MOCKUP.has(p.img) || !!p.lblMain;   // mockup, or label artwork shown instead of a photo
  const isPhoto = p => p.dir !== "cards" && (!notReal(p) || !!p.inside);
  const imgPaths = (p, v) => notReal(p) && p.inside ? [`assets/products/${p.inside}-900.webp`]
    : p.src === "list" ? [`assets/products/list/${p.file}`]
    : p.src === "cat" ? [900, 1600].map(w => `assets/products/${p.dir}/${p.img}-${w}.webp`)
    : [900, ...(p.hi ? [1600] : [])].map(w => `assets/products/${p.img}-${w}.webp`);
  const altText = p => `${p.name}${p.size ? ", " + p.size : ""}${p.dir === "cards" ? " — product card (photo coming soon)" : p.lblMain ? " — label" : " — package"}`;

  /* ---------- structured data ---------- */
  const STORE_ID = () => base() + "/#store", ORG_ID = () => base() + "/#org";
  function org() {
    return { "@type": "Organization", "@id": ORG_ID(), name: NAME, legalName: C.legal, ...(C.dba ? { alternateName: C.dba } : {}), url: base() + "/",
      logo: abs("assets/brand/juntu-logo-320.png"), telephone: C.phone,
      ...((CFG.seo && CFG.seo.sameAs || []).length ? { sameAs: CFG.seo.sameAs } : {}) };
  }
  function store() {
    const s = { "@type": "GroceryStore", "@id": STORE_ID(), name: NAME, legalName: C.legal, url: base() + "/",
      image: ["assets/store/juntu-exterior-1122.webp", "assets/store/juntu-interior-1122.webp"].map(abs),
      logo: abs("assets/brand/juntu-logo-320.png"), telephone: C.phone, slogan: "Your Taste of Africa & the Caribbean",
      address: { "@type": "PostalAddress", streetAddress: C.street, addressLocality: C.city, addressRegion: C.regionCode, postalCode: C.zip, addressCountry: "US" },
      hasMap: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${NAME}, ${ADDR}`),
      areaServed: [...AREA.map(n => ({ "@type": "Place", name: `${n}, ${AREA_ST[n] || "TN"}` })), { "@type": "Country", name: "United States" }],
      parentOrganization: { "@id": ORG_ID() }, currenciesAccepted: "USD" };
    const g = CFG.seo && CFG.seo.geo; if (g && g.lat && g.lng) s.geo = { "@type": "GeoCoordinates", latitude: g.lat, longitude: g.lng };
    const h = CFG.seo && CFG.seo.openingHours; if (h && h.length) s.openingHoursSpecification = h;
    if (CFG.seo && (CFG.seo.sameAs || []).length) s.sameAs = CFG.seo.sameAs;
    return s;
  }
  function crumbs(list) {
    return { "@type": "BreadcrumbList", itemListElement: list.map(([n, r], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: abs(path(r)) })) };
  }
  function product(p, avail) {
    const b = brandOf(p), c0 = p.cats[0];
    const o = { "@type": "Offer", url: abs(path("p-" + p.id)), priceCurrency: "USD", price: (Math.round(p.price * 100) / 100).toFixed(2),
      itemCondition: "https://schema.org/NewCondition", seller: { "@id": ORG_ID() } };
    /* Only what the owner set on her stock page; "Subject to availability" is left unstated. */
    if (p.stock === 0 || avail === "out") o.availability = "https://schema.org/OutOfStock";
    else if (avail === "in") o.availability = "https://schema.org/InStock";
    const x = { "@type": "Product", "@id": abs(path("p-" + p.id)) + "#product", name: p.name, description: p.desc || p.name,
      sku: p.sku || p.id, category: catName(c0), offers: o };
    if (isPhoto(p)) x.image = imgPaths(p).map(abs);
    if (b) x.brand = { "@type": "Brand", name: b };
    if (p.upc) x.gtin = String(p.upc);
    if (p.size) x.size = p.size;
    return x;
  }
  function graph(r, Pfind, avail) {
    const g = [org()];
    const home = ["Home", "home"];
    if (["home", "about", "visit", "pickup", "contact", "fresh-halal"].includes(r)) g.push(store());
    if (r === "home") g.push({ "@type": "WebSite", "@id": base() + "/#website", name: NAME, url: base() + "/", publisher: { "@id": ORG_ID() }, inLanguage: "en-US" });
    if (r && r.startsWith("p-")) {
      const p = Pfind && Pfind(r.slice(2));
      if (p) { const c = p.cats[0]; if (!p.call) g.push(product(p, avail)); g.push(crumbs([home, ["Shop", "shop"], [catName(c), catRoute(c)], [p.name, r]])); }
    } else if (r === "juntu-collection" || (r && r.startsWith("shop-"))) {
      const c = r === "juntu-collection" ? "juntu" : r.slice(5);
      g.push(crumbs([home, ["Shop", "shop"], [catName(c), r]]));
    } else if (r && r !== "home" && PAGE_PATH[r]) {
      g.push(crumbs([home, [meta(r).t.split(" | ")[0].split(":")[0], r]]));
    }
    return { "@context": "https://schema.org", "@graph": g };
  }

  W.JUNTU_SEO = { CAT_SLUG, PAGE_PATH, DRAFT_PAGES, CAT_TEXT, PAGES, AREA, path, route, href, fixLinks, base, abs, meta, robots,
    productMeta, graph, product, store, isSenegalese, isPhoto, altText, imgPaths, catRoute, MOCKUP, brandOf, catName };
})(typeof window !== "undefined" ? window : globalThis);
