# Juntu Market — search, Google and launch setup

Prepared by Dalal Technologies, Dec 11, 2026. Everything below is built. The steps at the end turn it on once the permanent domain is connected.

## What the site now has

**Real page addresses.** Each page has its own URL, which Google can index:

- `/shop/` lists all products.
- There are 7 department pages, for example `/shop/african-groceries/` and `/shop/juntu-signature-collection/`.
- `/senegalese-groceries/` covers thiakry, bouye, arraw, noflaye, thiéré, netetou and similar products.
- Each priced product has its own page at `/products/<name>/`.
- The store pages are `/about/`, `/visit-our-store/`, `/local-pickup/`, `/shipping/`, `/returns/`, `/contact/`, `/faq/` and `/halal-meat-fresh-produce/`.

Cart, checkout, search and order tracking stay at `/#cart`, `/#checkout`, and so on. Search engines never index them.

Old links such as `/#p-juntu-thiakry` still work. They now open the real page address.

**How the pages are built.** On every Netlify deploy, `tools/seo_build.mjs` runs the real storefront once for each page and saves the result as plain HTML. Crawlers and link previews therefore see the same text that shoppers see. Each page gets:

- a unique title and meta description, written in English with the French and Wolof names people search for (bouye, dégué, noflaye, thiéré, huile de palme…);
- a canonical URL;
- Open Graph and Twitter preview tags.

**Structured data** (schema.org):

| Type | Where it appears |
|---|---|
| `GroceryStore` | Home, About, Visit, Pickup, Contact and Halal pages. Includes the address, phone, map link and the Memphis-area service area. |
| `Organization` | Every page. |
| `Product` + `Offer` | Product pages. Offers use USD prices taken from the catalog. |
| `BreadcrumbList` | Department and product pages. |

Availability appears in the structured data only when Jamila has marked a product **Available** or **Sold out** on her stock page. "Subject to availability" is never presented as in stock.

**Other files**

- `sitemap.xml`, with product photos included, plus `robots.txt` and `_headers`. All three are generated on each deploy.
- `/merchant-feed.xml`, a Google Merchant Center feed served live by `netlify/functions/merchant-feed.mjs`.
- **Google Analytics 4 e-commerce events**: `page_view`, `view_item_list`, `view_item`, `search`, `add_to_cart`, `remove_from_cart`, `view_cart`, `begin_checkout`, `add_shipping_info`, `add_payment_info` and `purchase`.
  - The purchase event is sent once, when the shopper returns from Stripe. It reports the real order number, the subtotal and the shipping cost.
  - Item ids are the store SKUs, the same ids used in the Merchant feed.

**What reaches Google is honest**

- Only products with a price that Jamila confirmed are published.
- These images are never sent to Google as product images:
  - the designed "photo coming soon" cards;
  - label-only artwork;
  - the ChatGPT pack mockups of the Juntu label.

  Where Jamila supplied a real photo of the product, that photo is used instead. To add a product back, replace the mockup with a real pack photo and remove its name from `MOCKUP` in `seo.js`.
- No GTIN is ever guessed. Juntu-label items are sent with `identifier_exists = no`.

## Still closed to search engines (on purpose)

Every page currently says `noindex`, and `robots.txt` blocks crawling. The site opens to Google by itself only when **all** of these are true:

1. `config.js` has `demo: false`;
2. `config.js` has `siteUrl` set to the final domain, for example `"https://www.juntumarket.com"`;
3. the deploy is the production deploy.

Deploy previews always stay `noindex`. The returns, privacy and terms pages also stay out of Google until `seo.policiesApproved: true` is set.

## Launch steps, once the domain is bought

1. **Domain.** Buy it on Namecheap. In Netlify, go to Domain management → Add domain, and point Namecheap's DNS to Netlify. Make the `www` address primary; Netlify then redirects the `.netlify.app` address to it.
2. **config.js.** Set `siteUrl`, set `demo: false`, then deploy. Check that `https://<domain>/robots.txt` lists the sitemap.
3. **Google Search Console.**
   1. Add a **Domain** property and verify it with the TXT record at Namecheap. The HTML-tag alternative also works: put the code in `seo.googleVerification`.
   2. Submit `https://<domain>/sitemap.xml`.
   3. Use URL Inspection on the home page and on one product page.
4. **Google Analytics 4.**
   1. Create a property in Jamila's Google account, with a web data stream for the domain.
   2. Paste the `G-…` ID into `analytics.ga4`.
   3. In GA4, mark `purchase` as a key event.
   4. Link GA4 to Search Console, and later to Merchant Center and Google Ads.
   5. Add a sentence about analytics cookies to the privacy policy.
5. **Google Merchant Center** (free listings now, Shopping ads later).
   1. Create the account under Jamila's Google account. The business details must exactly match the business name, address and phone below.
   2. Verify and claim the website.
   3. **Shipping.** Use the flat FedEx table from the website:

      | Package weight | Most states | Western states (ZIP codes starting 8 or 9) |
      |---|---|---|
      | Up to 10 lb | $30 | $30 |
      | 10 to 20 lb | $40 | $55 |
      | 20 to 30 lb | $45 | $75 |

      Transit time is 2 to 6 business days. Exclude Alaska, Hawaii, Puerto Rico and military addresses.
   4. **Returns.** Merchant Center needs a return policy. Jamila has to decide it; nothing is written for her.
   5. **Products.** Go to Add products → From a file → Scheduled fetch, and enter `https://<domain>/merchant-feed.xml`, fetched daily.
   6. The feed only includes products that Jamila marks **Available** or **Sold out** on her stock page (`/owner.html`). Products she leaves on "Subject to availability" are kept out.
6. **Google Business Profile.** Use exactly the same business name, address and phone as the website (below). Add the website URL, the store hours and the store photos. Then fill in `seo.openingHours`, `seo.geo` (the map pin) and `seo.sameAs` (the profile links) in `config.js`.

## Business name, address and phone (use everywhere, character for character)

Juntu African Market · 3826 E Shelby Dr, Memphis, TN 38118 · (901) 691-2274

Legal name: African & Caribbean Market LLC, doing business as Juntu Market LLC (registered dba). Use the legal name only where a form asks for the legal entity (Stripe account details, Merchant Center business verification, tax forms). Customers see the store name, Juntu African Market, everywhere else, including the Stripe payment page (Stripe → Settings → Business → Public details → Public business name).

## Waiting on Jamila

- **Store hours.** No hours are published anywhere until she gives them.
- **Google Business Profile.** She doesn't have one yet. Create it with the exact name, address and phone above.
- **Return and refund policy.** Wording is needed for the website and for Merchant Center.
- **Stock statuses.** Mark products Available or Sold out on the stock page; this is what lets them into Merchant Center.
- **Real pack photos for the Juntu label.** The gallon and half-gallon palm oil, baobab, thiakry, arraw and noflaye currently use mockups or label art, so they don't go to Google.
- **Photos for 103 products.** They still show a designed card, so they don't go to Google.
- **Sizes for the 10 flavoring essences.** The size (ml) isn't visible on the photos.
- **Prices to double-check.** Semolina / Semovita 2 lb and 10 lb are both $4.99. The Adja bouillon cube is hidden until Jamila says what $6.99 buys and gives the price of one cube.
