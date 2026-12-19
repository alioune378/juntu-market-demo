/* GET /merchant-feed.xml — Google Merchant Center product feed (free listings now, Shopping ads later).
   Dalal Technologies.

   Accuracy rules (Google suspends stores whose feed disagrees with the website):
   - Only products with an owner-confirmed price (price > 0), exactly as on the website.
   - Only products with a real photograph (no "photo coming soon" cards, no pack mockups; see seo.js).
   - Availability comes ONLY from the owner's stock page (owner.html): "Available" -> in_stock,
     "Sold out" -> out_of_stock. Products still on "Subject to availability" are left out of the feed until
     the owner confirms them, because Google needs a definite in/out answer.
   - No GTIN is ever guessed. Juntu's own label (no barcode) is sent with identifier_exists = no.
   In Merchant Center: Products -> Add products -> "Add products from a file" -> scheduled fetch of
   https://<domain>/merchant-feed.xml (daily). */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { readAvailability } from "../lib/avail.mjs";

function load(name) {
  for (const dir of [process.cwd(), path.resolve(process.cwd(), ".."), "/var/task"]) {
    const p = path.join(dir, name);
    if (fs.existsSync(p)) return fs.readFileSync(p, "utf8");
  }
  throw new Error("missing " + name);
}
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));

export function buildFeed(W, avail, base) {
  W.JUNTU_SITE_URL = base;
  const SEO = W.JUNTU_SEO, C = W.JUNTU_CONFIG.store || {};
  const items = [], skipped = { no_photo: 0, availability_not_confirmed: 0 };
  for (const p of (W.JUNTU_PRODUCTS || []).filter(x => x.price > 0)) {
    if (!SEO.isPhoto(p)) { skipped.no_photo++; continue; }
    const st = p.stock === 0 ? "out" : (avail[p.id] || {}).status;
    if (st !== "in" && st !== "out") { skipped.availability_not_confirmed++; continue; }
    const imgs = SEO.imgPaths(p).map(SEO.abs);
    const brand = SEO.brandOf(p);
    const own = /^juntu$/i.test(brand);
    const title = [brand && !p.name.toLowerCase().startsWith(brand.toLowerCase()) ? brand : "", p.name, p.size].filter(Boolean).join(" ").slice(0, 150);
    const f = [
      ["g:id", p.sku || p.id], ["g:title", title], ["g:description", (p.desc || p.name).slice(0, 5000)],
      ["g:link", SEO.abs(SEO.path("p-" + p.id))], ["g:image_link", imgs[imgs.length - 1]],
      ...imgs.slice(0, -1).map(u => ["g:additional_image_link", u]),
      ["g:availability", st === "in" ? "in_stock" : "out_of_stock"], ["g:price", p.price.toFixed(2) + " USD"],
      ["g:condition", "new"], ["g:google_product_category", p.cats[0] === "home" ? "638" : "422"], ["g:product_type", SEO.catName(p.cats[0])]
    ];
    if (brand) f.push(["g:brand", brand]);
    if (p.upc) f.push(["g:gtin", p.upc]);
    else if (own || !brand) f.push(["g:identifier_exists", "no"]);
    if (p.wt) f.push(["g:shipping_weight", p.wt + " lb"]);
    items.push("<item>" + f.map(([k, v]) => `<${k}>${esc(v)}</${k}>`).join("") + "</item>");
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>
<title>${esc(C.name || "Juntu African Market")}</title><link>${esc(base + "/")}</link>
<description>Products from ${esc(C.name || "Juntu African Market")}, Memphis, TN</description>
${items.join("\n")}
</channel></rss>
`;
  return { xml, count: items.length, skipped };
}

export default async () => {
  const W = { window: null };
  W.window = W;
  vm.createContext(W);
  for (const f of ["config.js", "data.js", "catalog.js", "seo.js"]) vm.runInContext(load(f), W);
  const base = String(W.JUNTU_CONFIG.siteUrl || process.env.URL || "").replace(/\/$/, "");
  const avail = (await readAvailability()) || {};
  const { xml, count, skipped } = buildFeed(W, avail, base);
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=900",
    "x-feed-items": String(count), "x-feed-skipped": JSON.stringify(skipped) } });
};

export const config = { path: "/merchant-feed.xml" };
