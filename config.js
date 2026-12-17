/* Juntu African Market — site configuration (Dalal Technologies).
   Everything the owner must confirm before launch lives here, so production changes are
   one-line edits rather than a rebuild. See docs/OWNER-APPROVALS.md. */
window.JUNTU_CONFIG = {
  /* DEMO MODE — set to false for production. Hides the "Demo preview" pill and the
     "Demo price" notes, and relabels test checkout copy. With siteUrl set, it also opens the
     site to Google (noindex tags and the robots.txt block are generated only while demo is true). */
  demo: true,

  /* Final domain, e.g. "https://www.juntumarket.com". Used for canonical + social metadata.
     Leave empty until the domain is connected; all asset paths are relative. */
  siteUrl: "https://juntumarket.com",

  store: {
    name: "Juntu African Market",
    legal: "African & Caribbean Market LLC",   // legal name (owner, Dec 11 2026)
    dba: "Juntu Market LLC",                 // registered assumed name (dba) of the LLC; store sign: Juntu African Market
    street: "3826 E Shelby Dr",
    city: "Memphis",
    region: "Tennessee",
    regionCode: "TN",
    zip: "38118",                 // E Shelby Dr between ~3300 and ~4700 is ZIP 38118 (public property records)
    phone: "+19016912274",        // from the storefront sign — do not change
    phoneDisplay: "+1 (901) 691-2274",
    phone2: "+19016660379",       // secondary line (contact page only) — OWNER TO CONFIRM
    phone2Display: "+1 (901) 666-0379",
    /* WhatsApp is shown ONLY when the owner confirms the number supports it. */
    whatsappConfirmed: false,
    whatsapp: "https://wa.me/19016912274",
    /* Store hours are NOT published until the owner confirms them. Example: "Mon–Sun 10am–8pm". */
    hours: "Open 7 days · Mon–Sat 9:30am–7:30pm · Sun 10:30am–6:30pm"   // confirmed by Pape Sene, Dec 15 2026
  },

  shipping: {
    /* Turn U.S. shipping on/off for the whole store. Pickup is always available. */
    enabled: true,
    /* Product categories that can never ship (perishables). Products also carry ship:true/false. */
    /* Owner confirmed (Dec 2026): everything ships, frozen and produce included. Leave empty unless a product becomes pickup-only. */
    pickupOnlyNote: "",
    /* Illustrative estimator for the demo only — replaced by live carrier rates at launch.
       No carrier, delivery date or free-shipping offer is promised anywhere on the site. */
    illustrativeRates: true,

    /* Live shipping rates charged at Stripe checkout — OWNER TO CONFIRM.
       While this list is empty, the "Ship to me" checkout is closed and customers are asked to
       choose store pickup or call. Each rate is a flat fee per order; freeOver (optional) makes it
       free once the cart subtotal reaches that amount. Example:
       { id: "ground", name: "FedEx Ground", amount: 15, freeOver: 150, minDays: 2, maxDays: 6 } */
    rates: [],

    /* Flat FedEx shipping by package weight and distance from Memphis (checked against 15+ of
       Jamila's real FedEx receipts, Dec 2026). When set, it replaces "rates" above.
       Package weight = items (product "wt") + boxLb for the box and packing.
       "far" = ZIP codes starting with farZipStarts (West / Mountain states). No free shipping. */
    flat: {
      name: "FedEx Ground",
      minDays: 2, maxDays: 6,
      boxLb: 1,
      farZipStarts: ["8", "9"],
      tiers: [
        { upToLb: 10, close: 30, far: 30 },
        { upToLb: 20, close: 40, far: 55 },
        { upToLb: 30, close: 45, far: 75 }
      ]
    },

    /* Faster FedEx services offered next to the flat Ground price above. The customer picks one in the cart.
       Each is priced live for the customer's ZIP from Jamila's own FedEx account through Shippo, and the
       label is bought for the same service. They only appear once SHIPPO_API_KEY is set in Netlify; until
       then (or if FedEx can't price a ZIP) customers simply see Ground. Remove a line to stop offering it.
       handling: dollars added to each faster quote for the box and packing (the Ground flat price already
       includes them) — OWNER TO CONFIRM. "days" is only used when FedEx returns no estimate. */
    express: {
      enabled: true,
      handling: 0,
      services: [
        { token: "fedex_express_saver", name: "FedEx Express Saver", days: 3 },
        { token: "fedex_2_day", name: "FedEx 2Day", days: 2 },
        { token: "fedex_standard_overnight", name: "FedEx Standard Overnight", days: 1 }
      ]
    },

    /* Automatic FedEx labels through Shippo (switches on when SHIPPO_API_KEY is set in Netlify).
       The box is picked from the order weight; sizes come from Jamila's real FedEx receipts. */
    labels: {
      provider: "shippo",
      carrier: "FedEx",
      preferServices: ["fedex_home_delivery", "fedex_ground"],
      labelFormat: "PNG",                       // 4x6 label, prints on a thermal or regular printer
      boxes: [
        { upToLb: 10, length: 12, width: 9, height: 7 },
        { upToLb: 20, length: 13, width: 12, height: 7 },
        { upToLb: 30, length: 14, width: 13, height: 9 }
      ]
    }
  },

  /* ---------- Search engines & Google (see docs/SEO-LAUNCH.md) ----------
     Pages are indexed only when ALL of these are true: demo is false, siteUrl is set, and the site is the
     production deploy on Netlify. Until then every page says "noindex" and robots.txt blocks crawlers. */
  seo: {
    /* Google Search Console "HTML tag" verification code (the content="…" value only). Optional if the
       domain is verified with a DNS TXT record at Namecheap, which is the recommended way. */
    googleVerification: "",
    /* Returns, privacy and terms stay out of Google until the owner approves the wording. */
    policiesApproved: false,
    /* Opening hours for Google, once the owner confirms them, e.g.
       [{ "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday","Tuesday"], opens: "10:00", closes: "20:00" }] */
    openingHours: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"], opens: "09:30", closes: "19:30" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Sunday"], opens: "10:30", closes: "18:30" }
    ],
    /* Exact map pin of the store (from the Google Business Profile), e.g. { lat: 35.02, lng: -89.9 } */
    geo: null,
    /* Official profile links (Google Business Profile, TikTok, Facebook, Instagram) once confirmed */
    sameAs: []
  },

  /* Google Analytics 4 Measurement ID, e.g. "G-ABC123XYZ". Empty = no analytics code is loaded.
     Google Merchant Center: products feed at /merchant-feed.xml (see docs/SEO-LAUNCH.md). */
  analytics: { ga4: "" },

  /* Card payments through the owner's own Stripe account. The secret key is never stored here:
     it lives in Netlify → Site configuration → Environment variables → STRIPE_SECRET_KEY.
     Use the Stripe sandbox key (sk_test_…) for testing, then the live key (sk_live_…) at launch. */
  payments: {
    stripe: true,
    statementDescriptorSuffix: ""   // optional; the statement name is set in Stripe → Settings → Public details
  }
};

/* Shipping quote shared by the website and the checkout function, so both always agree.
   Returns { ok, amount, far, lb } or { ok: false, reason }. */
window.JUNTU_SHIP_QUOTE = function (zip, itemsLb) {
  const f = (window.JUNTU_CONFIG.shipping || {}).flat;
  if (!f || !f.tiers || !f.tiers.length) return { ok: false, reason: "not_configured" };
  zip = String(zip || "").trim();
  if (!/^\d{5}$/.test(zip) || zip === "00000") return { ok: false, reason: "bad_zip" };
  const p = +zip.slice(0, 3);
  if (p <= 9 || (p >= 967 && p <= 969) || p >= 995 || (p >= 340 && p <= 349)) return { ok: false, reason: "area" }; // PR/VI, HI/GU, AK, military
  const lb = Math.round(((Number(itemsLb) || 0) + (f.boxLb || 0)) * 10) / 10;
  const tier = f.tiers.find(t => lb <= t.upToLb);
  if (!tier) return { ok: false, reason: "heavy", lb };
  const far = (f.farZipStarts || []).includes(zip[0]);
  return { ok: true, amount: far ? tier.far : tier.close, far, lb, name: f.name, minDays: f.minDays, maxDays: f.maxDays };
};
