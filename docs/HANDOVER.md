# Juntu African Market — Demo Handover
Prepared by Dalal Technologies · private, do not publish

## 1. What the demo is (and is not)
| Works in the demo | What runs it at launch |
|---|---|
| Browsing, categories, filters, sort, search with local names & typos | Shopify collections + Search & Discovery app (synonyms) |
| Cart that survives refresh, drawer + full cart page | Shopify cart |
| Pickup vs shipping, pickup-only blocking | Shopify shipping profiles + Local pickup |
| ZIP shipping preview (**illustrative numbers**) | Live FedEx carrier-calculated rates |
| Checkout with test data, **simulated** payment, test confirmation | Shopify hosted checkout (Shop Pay, Apple Pay, Google Pay, cards) |
| Account “Buy again”, order tracking (test orders on this device) | Shopify customer accounts & order status pages |

- No card data is collected. No payment is made. Prices are provisional. Stock is not connected.
- The `noindex` meta tag keeps the preview out of search engines. Remove it at launch, or password-protect the store.
- A small **Demo preview** button in the announcement bar explains all of this to the viewer. Turn it off with `demo: false` in `config.js`.
- The full list of owner approvals and integrations still to connect is in `docs/OWNER-APPROVALS.md`.

## 2. Products (19 live in the demo)
- **8 with Juntu's own photos**: 5 Juntu-label products (palm oil, baobab, thiakry, noflaye, arraw), Sunquick, Peak 380 mL, Herb To Body Sea Moss Bitter.
- **11 West African staples from the Africa Supermarket asset pack**, all with real product photos:
  - Tropiway Cocoyam Fufu Flour, Tropical Sun Fragrant Rice, Afrigrid Ijebu Garri (2 kg), Honey Beans Oloyin (5 lb), Maggi Chicken Cubes, Titus Sardines (125 g), Rosa Margarine (450 g), Indomie Onion Chicken (70 g), NIDO Fortificada (12.6 oz), Bird's Custard, Milo Tin (1.5 kg).
  - Peak 13 oz from that pack was skipped because Juntu has her own Peak photo.
  - The photos come from retailer sites (listed in `assets/products/list/SOURCES.csv`). They are fine for the private demo. Before public launch, confirm Juntu stocks each item and replace each photo with her own shelf photo or a licensed manufacturer image.
- The owner confirmed (Nov 25 2026) there is no restaurant or prepared food, so Jamila Kitchen and all prepared-meal references were removed. Fresh halal meat, fish and produce are presented as in-store/pickup information only. No photos or menu were supplied, so nothing was invented. The pickup-only logic is built and tested (set `ship:false` on a product).
- `docs/shopify-products-import.csv` holds all 19 products as **draft**. Upload the images to Shopify Files and swap in their URLs before importing. `docs/catalog-verification-checklist.md` is the sheet to review with Khadija.

## 2b. Photography notes (redesign, Nov 2026)
- The 8 Juntu photos were cut out onto a uniform studio background (#F5F5F3) with a soft shadow.
- On palm oil, Peak and Sunquick, the hands were removed by tracing each product's outline. Packaging, labels, sizes and text are unaltered; only a thin strip at the edges (under 5% of each image) was filled where fingers overlapped. New studio photos of these three are still recommended before launch.
- The hero image and department circles (rice, spices, beans, peppers, hibiscus, cassava) come from the AI-generated ingredient photos in the Africa Supermarket pack. They are mood imagery, not products. Replace them with a real photo shoot of Juntu's ingredients when possible.
- `assets/brand/hero-1600.webp` (desktop) and `hero-m.webp` (mobile) are separate crops; the mobile hero is designed independently.

## 2c. Final refinement (Nov 25 2026)
- **Real store photography**: the enhanced exterior and interior photos replace the old storefront crops (`assets/store/`, WebP at 480/800/1122 px). Both are shown whole at their natural 1122×1402 ratio and are never cropped. The full sign, logo, phone number, building number 3826, entrance, windows and brick wall stay visible. Tap or click to open them full screen (with swipe and arrow keys).
- **One store section**: "Our Memphis Market" near the bottom of the homepage, plus a `#visit` page. The exterior photo appears only once on the homepage.
- **Signature Collection**: deep green, warm cream and gold panel with all 5 Juntu products, plus a dedicated `#juntu-collection` page.
- **Departments**: only categories with real products are shown (Juntu Signature, Rice Grains & Flours, Oils & Seasonings, African Pantry, Caribbean Favorites, Beverages, Health & Wellness). Each opens a filtered collection.
- **Header and search**: larger logo, "Search groceries…" on phones, a labelled pickup/ship control, popular searches and departments shown when the search box is focused, and suggestion chips when there are no results.
- **Mobile app feel**: an active-tab indicator in the bottom navigation, cart count read out to screen readers, scroll position restored when going back to a list, and the iPhone safe area respected.
- **Honesty fixes**: no carrier is named on the public site, WhatsApp is hidden until confirmed, hours are not published, policies are labelled as drafts, and the newsletter form (which could not send) was removed.
- **New config file**: `config.js` holds demo mode, store facts, WhatsApp and hours toggles, and shipping on/off.
- **QA**: tested at 375, 390, 430, 820 and 1440 px with no horizontal overflow and no script errors. The full journey (department → product → add → quantity → search → cart → remove → checkout validation → pickup/ship → confirmation) was run automatically. All internal links resolve.

## 3. Shopify integration path
1. Create the Shopify store (Basic plan is enough to start) and connect the domain.
2. Build an Online Store 2.0 theme from this design. Each homepage block becomes a reusable section: announcement bar, hero, category tiles, product tabs, Signature Collection, African/Caribbean panels, two ways to shop, Our Memphis Market, trust row, footer. The owner can then edit banners, text and featured collections in the theme editor without code.
3. Import products from the CSV (after verification). Create collections: Juntu Signature, Rice Grains & Flours, Oils & Seasonings, Pantry Essentials, African Favorites, Caribbean Favorites, Drinks & Beverages, Beauty & Wellness.
4. Install **Search & Discovery** (free) and add synonym groups: thiakry = dégué = chakery · baobab = bouye = pain de singe · peanut powder = noflaye = groundnut · arraw = millet granules = granulé de mil · palm oil = red palm oil · garri = gari · poundo = pounded yam · yam flour = elubo · honey beans = oloyin.
5. Payments: activate Shopify Payments, Shop Pay, Apple Pay and Google Pay. Guest checkout stays on (Settings → Checkout → customer accounts optional).
6. Taxes: turn on Tennessee tax collection in Settings → Taxes. Confirm food-rate treatment with the accountant.
7. Tracking (GA4, Merchant Center, Meta and TikTok pixels): connect them through Shopify’s official apps only after the privacy banner is set up.

## 4. FedEx shipping setup
1. Open or locate a FedEx account for African & Caribbean Market LLC (dba Juntu Market LLC).
2. To get live FedEx rates at checkout, either:
   - (a) use the Shopify plan that includes third-party carrier-calculated shipping, or add it as a feature, then connect FedEx in Settings → Shipping and delivery → Carrier accounts; or
   - (b) use a supported app such as ShipStation or Easyship that returns live FedEx rates.
   Credentials are entered only in Shopify or the app, never in theme code.
3. Enter the real packed **weight** on every product. Set up saved **package sizes** (e.g. small box, medium box, gallon-oil box).
4. Create two shipping profiles:
   - **Ships nationwide**: shelf-stable items.
   - **Pickup only**: meat, fish, frozen and produce. Give this profile no shipping zones, so checkout cannot ship these items.
5. Optional: add a handling fee for packaging if Khadija decides on one.
6. Place a test order to 3 or more ZIP codes (local TN, East Coast, West Coast) and compare the rates against FedEx.com.

## 5. Local pickup setup
- Settings → Shipping and delivery → Local pickup → enable **3826 E Shelby Dr**.
- Pickup instructions: “Wait for your ‘ready for pickup’ message. Bring your order number.”
- Set “usually ready in…” **only** after Khadija confirms a real preparation time.
- Customers are only told an order is ready when Khadija taps **Mark as ready for pickup**. Shopify then sends the notification.

## 6. Owner’s daily routine (Shopify admin or mobile app)
1. **Morning**: open *Orders*, filter by *Unfulfilled*.
2. **Pickup orders**: gather the items, then tap **Mark as ready for pickup** (the customer gets a text/email). When the customer collects, tap **Mark as picked up**.
3. **Shipping orders**: pack, then tap **Create shipping label**. Choose the FedEx service the customer paid for and print the label. Tracking is emailed to the customer automatically.
4. **Stock and prices**: open *Products*, choose the item and edit the price or quantity. To add a product, tap **Add product** and upload a photo.
5. **Refunds**: open the order, tap **Refund** and choose the items.
6. **Promotions**: go to *Discounts* and create a code or automatic discount (only when approved).
7. **Weekly**: check *Analytics* for top products and sales. Check *Customers* for repeat buyers.
WhatsApp stays available for questions, but customers no longer need it to buy.

## 7. Production launch checklist
- [ ] Shopify subscription and plan chosen (carrier-calculated shipping available)
- [ ] Domain connected
- [ ] Shopify Payments, Shop Pay, Apple Pay and Google Pay activated
- [ ] FedEx account connected and carrier rates tested
- [ ] Confirmed prices for every product
- [ ] Actual packed weights and package dimensions
- [ ] Inventory counts verified
- [ ] Stock confirmed for the 11 staples from the Africa Supermarket pack; their retailer photos replaced with owner or licensed photos
- [ ] Shipping policy approved
- [ ] Returns & refunds, privacy and terms policies approved (pages currently say they will be published)
- [ ] Business hours confirmed, then set `store.hours` in `config.js` (the site currently says “please call”; the window poster says “Open 7 days a week”)
- [ ] WhatsApp confirmed on 901-691-2274, then set `whatsappConfirmed: true`
- [ ] Verified social media profiles (none linked yet)
- [ ] Ownership of the similarly named Houston business clarified (excluded for now)
- [ ] `demo: false` in `config.js`; remove `noindex` (index.html + netlify.toml); submit the sitemap in Search Console
- [ ] End-to-end test orders: 1 pickup, 1 in-state shipment, 1 out-of-state shipment, 1 refund

## 8. Testing done on the demo (all passed)
Memphis pickup order with several items · out-of-state order with shipping estimate and express option · pickup-only item blocked when shipping is selected (switch-to-pickup and remove options) · search by alternative names and misspellings (degue, bouye, noflaye, millet granules, thiakri, baobob, sunqick, gari, maggie, foufou, oloyin) · quantity changes · cart persists after refresh · guest checkout with validation errors · remove and undo · 360 px phone with no sideways scrolling on every page · every internal link and route · no console errors.

## Card payments (Stripe) — added Dec 2026
Payments go to the owner's own Stripe account (African & Caribbean Market LLC, dba Juntu Market LLC) and pay out to her bank.

- Code: `netlify/functions/create-checkout.mjs` (served at `/api/checkout`). It re-reads every price
  from `data.js` and every shipping rule from `config.js`, so prices can't be changed in the browser.
- Secret key: Netlify → Site configuration → Environment variables → `STRIPE_SECRET_KEY`.
  Sandbox key (`sk_test_…`) for testing with card 4242 4242 4242 4242; live key (`sk_live_…`) at launch.
  Never commit the key or send it by chat/email. Redeploy after changing it.
- Without the key the site keeps working with the simulated test order.
- Shipping: `config.js` → `shipping.rates`. Empty = "Ship to me" checkout closed (pickup still works).
  Example: `{ id: "ground", name: "FedEx Ground", amount: 15, freeOver: 150, minDays: 2, maxDays: 6 }`
- Sales tax is not collected yet (owner to decide with her accountant; Stripe Tax can be switched on).
- Order alerts: in Stripe, turn on email notifications for successful payments. Each payment shows
  "Store pickup (Memphis)" or "Ship to customer", the customer's name, phone and items.
- Before launch: confirm real prices in `data.js`, then set `demo: false` in `config.js`.

## Order tracking (Dec 2026)
- Each checkout gets an order number like `JM-261208-K7QD`. It's set as the Stripe `client_reference_id` and appears in the metadata of the session and the payment.
- A record is saved in Netlify Blobs (store `juntu-orders`). It starts as "pending" and becomes "received" once Stripe shows it paid; the check runs when the owner or the customer opens the order.
- Customers: `#track` (order number + checkout email) shows the status timeline and the FedEx tracking number with a "Track on FedEx" link. Orders placed on a device are listed under Account and on the track page.
- Owner: `owner.html` → Orders tab (same PIN as stock).
  - Shipping orders: Packed → enter tracking number → Shipped → Delivered.
  - Pickup orders: Being prepared → Ready for pickup → Picked up.
  - "Text customer" opens a prefilled SMS with the tracking link.
- APIs: `/api/order` (public, email must match) and `/api/owner-orders` (PIN).
- Not included: automatic emails or texts. Stripe can email payment receipts (Stripe → Settings → Emails). Tracking emails would need an email service.

## Automatic FedEx labels, tracking and emails (Dec 2026)
Owner workflow: Orders tab → **Create FedEx labels** (one tap for all new shipping orders) → **Print labels** (one print job, 4x6) → stick on boxes → drop at FedEx or schedule a pickup.
- `/api/labels` buys each label through Shippo. The box comes from the order weight (`config.shipping.labels.boxes`). It picks the cheapest FedEx Home Delivery or Ground rate (falling back to the cheapest FedEx service) and never buys twice. The tracking number and label cost are saved on the order.
- `/api/shippo-webhook?token=…`: Shippo "Track Updated" events move orders to "shipped" on the first FedEx scan and to "delivered" on delivery. FedEx returns or failures show as red notes on the owner page.
- Emails (via Resend) go out when the label is created ("on its way" + tracking), on delivery, and when a pickup order is marked ready. With no email service set up, nothing is sent and the owner page shows "Text customer" instead.
- If an order is shipped at the FedEx counter instead, enter its tracking number under "Shipped at the FedEx counter instead?".

### Faster FedEx services at checkout (Dec 2026)
- Customers choose their FedEx service in the cart: **FedEx Ground** (the flat price by weight and distance in `config.shipping.flat`), or a faster service from `config.shipping.express.services` (FedEx Express Saver, FedEx 2Day, FedEx Standard Overnight).
- Faster services are priced live for the customer's ZIP and package weight from the owner's own FedEx account through Shippo (`/api/ship-rates`). The checkout function re-prices the chosen service on the server, so the browser can't change the price. Quotes are cached for 15 minutes so the cart and the payment page agree.
- The order records the service (`service`, `serviceName`). The owner page shows "Customer paid for FedEx 2Day", and **Create label** buys exactly that service. If FedEx no longer offers it for the address, the order shows a red note to call the customer.
- `config.shipping.express.handling` adds a fixed amount to each faster quote for the box and packing (the Ground flat price already includes them). It is 0 until the owner decides.
- Faster services only appear once `SHIPPO_API_KEY` is set and the FedEx account is connected in Shippo. Until then, or if FedEx can't price a ZIP, customers see Ground only. Set `express.enabled: false` to offer Ground only.
- After adding the Shippo test key, check one cart in the browser: the faster options should appear a moment after entering a ZIP code. If they don't, look at the `ship_rates_error` lines in the Netlify function logs.

Netlify environment variables:
| Variable | Status |
|---|---|
| `SHIPPO_API_KEY` | still needed: `shippo_test_…` first, `shippo_live_…` at launch |
| `SHIPPO_WEBHOOK_TOKEN` | set |
| `RESEND_API_KEY`, `NOTIFY_FROM` | still needed, after the domain is bought and verified in Resend |
| `OWNER_EMAIL` | still needed: where new-order alerts go (Jamila's email) |
| `STRIPE_WEBHOOK_SECRET` | still needed: Stripe → Developers → Webhooks → endpoint `https://<site>/api/stripe-webhook`, event `checkout.session.completed`, copy the `whsec_…` secret |

Order confirmation (Dec 11 2026): when Stripe reports a paid checkout, `/api/stripe-webhook` marks the order received, emails the customer a confirmation (items, total, pickup or shipping next steps) and emails the store a new-order alert, each once. Stripe itself does not email receipts in test mode.

Webhook URL to add in Shippo (Settings → Webhooks, event "Track Updated"): `https://<site>/api/shippo-webhook?token=<SHIPPO_WEBHOOK_TOKEN>`
