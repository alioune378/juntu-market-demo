#!/usr/bin/env node
/* Juntu African Market — search-engine page builder (Dalal Technologies).
   Runs on every Netlify deploy (netlify.toml → [build] command). It runs the real storefront (app.js) once per
   page in a sandbox and saves what it draws as a plain HTML page, so Google, Bing, Merchant Center and link
   previews see the same content, title, description, canonical address and structured data as shoppers.

   Writes (all generated, not in git):
     index.html (home, updated in place)  shop/…  products/<id>/  about/ visit-our-store/ local-pickup/ shipping/
     returns/ contact/ faq/ privacy/ terms/ senegalese-groceries/ halal-meat-fresh-produce/  404.html
     sitemap.xml  robots.txt  _headers

   Search engines are let in only when config.js has demo:false AND siteUrl set AND this is the production
   deploy. Otherwise every page is "noindex" and robots.txt blocks crawling. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const TEMPLATE = read("index.html");
const SRC = ["config.js", "data.js", "catalog.js", "seo.js", "app.js"].map(f => [f, read(f)]);

/* ---------- a tiny stand-in for the browser, enough for app.js to draw a page ---------- */
function element(store = {}) {
  /* Every unknown property is another stand-in that can also be called, so chains such as
     document.documentElement.style.setProperty(...) or el.querySelector("x").focus() just do nothing. */
  const t = Object.assign(function () {}, { innerHTML: "", textContent: "", value: "", dataset: {}, style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false } }, store);
  return new Proxy(t, {
    get: (o, k) => k in o && k !== "length" && k !== "name" ? o[k] : k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined
      : ["querySelectorAll", "getElementsByTagName"].includes(k) ? () => []
      : ["closest", "querySelector"].includes(k) ? () => null : element(),
    apply: () => element(),
    set: (o, k, v) => { o[k] = v; return true; }
  });
}
function run(pathname, base, launch) {
  const els = {};
  const q = s => els[s] || (els[s] = element());
  const head = element({ querySelector: () => null, appendChild() {} });
  const doc = element({ title: "", head, body: element(), activeElement: element(),
    querySelector: s => s.startsWith("meta[") ? null : q(s), querySelectorAll: () => [], createElement: () => element(),
    getElementById: id => q("#" + id), addEventListener() {} });
  const loc = { pathname, hash: "", search: "", origin: base, href: base + pathname };
  const sb = { document: doc, location: loc, history: { pushState() {}, replaceState() {} }, console,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
    navigator: { userAgent: "seo-build" }, URL, URLSearchParams, Intl, Math, JSON, Date,
    fetch: () => new Promise(() => {}), setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, requestAnimationFrame: () => 0,
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), addEventListener() {}, removeEventListener() {},
    scrollTo() {}, scrollY: 0, innerWidth: 1280, innerHeight: 900, getComputedStyle: () => element(),
    IntersectionObserver: class { observe() {} disconnect() {} }, HTMLElement: class {}, Element: class {}, Event: class {} };
  sb.window = sb; sb.self = sb; sb.globalThis = sb;
  sb.JUNTU_SITE_URL = base;
  vm.createContext(sb);
  for (const [f, code] of SRC) vm.runInContext(code, sb, { filename: f });
  sb.JUNTU_INDEXABLE = launch;
  return { main: q("#main").innerHTML, nav: q("#navlinks").innerHTML, mega: q("#megain").innerHTML, visit: q("#fvisit").innerHTML, W: sb };
}

/* ---------- settings ---------- */
const probe = run("/", "https://example.invalid", false).W;
const CFG = probe.JUNTU_CONFIG;
const ENV = process.env;
const BASE = String(CFG.siteUrl || ENV.URL || "https://juntu-market-demo.netlify.app").replace(/\/$/, "");
const LAUNCH = CFG.demo === false && !!CFG.siteUrl && (ENV.CONTEXT ? ENV.CONTEXT === "production" : true);
const SEO = probe.JUNTU_SEO;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- which pages exist ---------- */
const PRODUCTS = (probe.JUNTU_PRODUCTS || []).filter(p => p.price > 0 || p.call);
const ids = new Set(); for (const p of PRODUCTS) { if (ids.has(p.id)) throw new Error("Two products share the id " + p.id); ids.add(p.id); }
const catsWithProducts = (probe.JUNTU_CATS || []).filter(c => PRODUCTS.some(p => p.cats.includes(c.id))).map(c => SEO.catRoute(c.id));
const ROUTES = ["home", "shop", "senegalese", ...catsWithProducts, ...PRODUCTS.map(p => "p-" + p.id),
  "about", "visit", "pickup", "shipping-info", "returns", "contact", "faq", "privacy", "terms", "fresh-halal"];

/* ---------- head ---------- */
function headFor(W, r) {
  const S = W.JUNTU_SEO, byId = id => PRODUCTS.find(p => p.id === id);
  const real = r !== "notfound";
  const m = real ? S.meta(r, byId) : { t: "Page not found | Juntu African Market", d: "This page isn’t available. Browse African and Caribbean groceries at Juntu African Market, Memphis." };
  const url = real ? S.abs(S.path(r)) : "";
  const p = r.startsWith("p-") ? byId(r.slice(2)) : null;
  const img = p && S.isPhoto(p) ? S.abs(S.imgPaths(p)[0]) : S.abs("assets/brand/og-image.jpg");
  const robots = real ? S.robots(r) : "noindex, follow";
  const ld = real ? S.graph(r, byId, null) : null;
  return [
    "<!--seo-->",
    `<title>${esc(m.t)}</title>`,
    `<meta name="description" content="${esc(m.d)}">`,
    `<meta name="robots" content="${robots}">`,
    url ? `<link rel="canonical" href="${esc(url)}">` : "",
    LAUNCH ? `<meta name="juntu-launch" content="1">` : "",
    CFG.seo?.googleVerification && r === "home" ? `<meta name="google-site-verification" content="${esc(CFG.seo.googleVerification)}">` : "",
    `<meta property="og:type" content="${p ? "product" : "website"}">`,
    url ? `<meta property="og:url" content="${esc(url)}">` : "",
    `<meta property="og:title" content="${esc(m.t)}">`,
    `<meta property="og:description" content="${esc(m.d)}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    p && p.price > 0 ? `<meta property="product:price:amount" content="${p.price.toFixed(2)}">\n<meta property="product:price:currency" content="USD">` : "",
    `<meta name="twitter:title" content="${esc(m.t)}">`,
    `<meta name="twitter:description" content="${esc(m.d)}">`,
    `<meta name="twitter:image" content="${esc(img)}">`,
    ld ? `<script type="application/ld+json" id="ldp">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : "",
    "<!--/seo-->"
  ].filter(Boolean).join("\n");
}
function page(r, pathname) {
  const out = run(pathname, BASE, LAUNCH);
  const fix = out.W.JUNTU_SEO.fixLinks;
  let h = TEMPLATE
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, () => headFor(out.W, r))
    .replace(/(<main id="main" tabindex="-1">)[\s\S]*?(<\/main>)/, (a, o, c) => o + fix(out.main) + c)
    .replace(/(<div class="wrap" id="navlinks">)[\s\S]*?(<\/div>)/, (a, o, c) => o + out.nav + c)
    .replace(/(<div class="wrap" id="megain">)[\s\S]*?(<\/div>\s*<\/div>\s*<\/header>)/, (a, o, c) => o + out.mega + c)
    .replace(/(<ul id="fvisit">)[\s\S]*?(<\/ul>)/, (a, o, c) => o + out.visit + c);
  if (r !== "home") h = h.replace(/<link rel="preload" as="image" href="assets\/brand\/hero-m\.webp"[^>]*>\n?/, "");
  if (!out.main || out.main.length < 200) throw new Error(`Page ${pathname} rendered empty`);
  return h;
}

/* ---------- write pages ---------- */
const written = [];
for (const r of ROUTES) {
  const p = SEO.path(r);
  const file = p === "/" ? "index.html" : path.join(p.replace(/^\//, ""), "index.html");
  fs.mkdirSync(path.join(ROOT, path.dirname(file)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, file), page(r, p));
  written.push([r, p]);
}
fs.writeFileSync(path.join(ROOT, "404.html"), page("notfound", "/page-not-found/"));

/* ---------- sitemap (pages Google may index) ---------- */
const today = new Date().toISOString().slice(0, 10);
const indexable = written.filter(([r]) => !(SEO.DRAFT_PAGES.has(r) && !CFG.seo?.policiesApproved));
const sm = ['<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...indexable.map(([r, p]) => {
    const prod = r.startsWith("p-") ? PRODUCTS.find(x => x.id === r.slice(2)) : null;
    const img = prod && SEO.isPhoto(prod) ? `<image:image><image:loc>${esc(BASE + "/" + SEO.imgPaths(prod)[0])}</image:loc></image:image>` : "";
    return `<url><loc>${esc(BASE + p)}</loc><lastmod>${today}</lastmod>${img}</url>`;
  }), "</urlset>", ""].join("\n");
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), sm);

/* ---------- robots.txt + headers ---------- */
fs.writeFileSync(path.join(ROOT, "robots.txt"), LAUNCH
  ? `User-agent: *\nAllow: /\nDisallow: /owner\nDisallow: /owner-review.html\nDisallow: /owner-tasks.html\nDisallow: /api/\n\nSitemap: ${BASE}/sitemap.xml\n`
  : `# Not launched yet (config.js demo:true or no siteUrl, or not the production deploy)\nUser-agent: *\nDisallow: /\n`);
fs.writeFileSync(path.join(ROOT, "_headers"), (LAUNCH ? "" : "/*\n  X-Robots-Tag: noindex, nofollow\n\n") +
  "/sitemap.xml\n  Cache-Control: public, max-age=0, must-revalidate\n\n/*/index.html\n  Cache-Control: public, max-age=0, must-revalidate\n");

console.log(`SEO build: ${written.length} pages + 404, ${indexable.length} in sitemap, base ${BASE}, ${LAUNCH ? "OPEN to search engines" : "noindex (not launched)"}`);
