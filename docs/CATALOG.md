# Juntu Market catalog system

Built by Dalal Technologies so the store can grow from 28 products to 500+ without rebuilding the site.

## One master list
`catalog/products.csv` is the master list. Each row is one product, keyed by **SKU** (`JM-001` …). The **UPC/EAN** goes in `upc` once it is scanned from the pack, and must be unique. The SKU never changes, even if the name, size or brand does.

| status | meaning | on the website? |
|---|---|---|
| `legacy` | one of the original 28, hand-written in `data.js` (row kept for SKU, UPC and image records) | yes |
| `staged` | suggested product, not confirmed by Jamila | **no** |
| `ready` | Jamila said YES and gave size, price and stock; still needs an authorized image | **no** |
| `live` | published by `promote` after every check passed | yes |
| `not-carried` | Jamila said NO (kept so it isn't suggested again) | no |

The site reads two generated files, never the CSV:
- `catalog.js`: live added products. The storefront and the checkout function both load it, so prices are always re-read on the server.
- `staged.js`: the hidden list for the owner check page only. The storefront and checkout never load it, so a staged product cannot be seen or bought.

## Owner workflow (Jamila)
1. Send her the link `https://<site>/owner-review.html`. It isn't linked from the site, and it's noindex.
2. She taps YES or NO on each product. For YES she writes the brand, size, price and how many she has. Answers save on her phone as she goes.
3. She taps **Send my answers**, which shares a CSV file through WhatsApp, text or email. **Save file** downloads the same file.
4. We run `python3 tools/catalog.py answers juntu-owner-answers-YYYY-MM-DD.csv`.
   - YES rows become `ready` (still hidden).
   - NO rows become `not-carried`.
   - Products she added herself get new SKUs.
   - Live and legacy products are never changed from the form.

## Publishing (developer)
1. Put the image in its category folder as `assets/products/<folder>/<name>-480.webp`, `-900.webp` and `-1600.webp`. Use a square canvas, with the product centred and not stretched, and never edit the packaging.
2. In the CSV, fill in `img`, `img_kind`, `img_source_url` and `img_permission` (who allowed it and when), plus `wt` (shipping weight) and `site_id`.
3. Run `python3 tools/catalog.py promote JM-0xx …`. It **refuses** any row that is missing any of these:
   - the owner's confirmation;
   - a price above 0;
   - the size;
   - the stock;
   - all three image files;
   - the source URL;
   - a recorded permission.
4. Commit and push. Netlify deploys automatically.

`python3 tools/catalog.py report` lists what each ready product is still missing.

A stock of `0` shows the product as "Sold out", and the checkout function rejects it.

## Image folders
`pasta`, `spreads`, `grains`, `traditional`, `beans-nuts`, `seasonings`, `canned`, `breakfast`, `oils-flours`, `drinks-snacks`, `private-label`, `owner-added`

The original 28 images stay where they are.

## Image sourcing rules
- **Commercial brands** (Maggi, Nido, Peak, Tropiway, Safi, Ziyad, Exeter…): use the product image supplied by the manufacturer or by the distributor Jamila buys from. Match it to the exact pack by size and UPC. Get a written OK (an email is fine) and record it in `img_permission`.
- **Retailer pages** (Walmart, Kroger, H-E-B, other African grocers) are **not** permission. Never use their images.
- **Juntu label, bulk items in Juntu bags, or when no authorized image exists**: use the owner's photo. Only remove the background. Never regenerate, retouch the label or invent details.
- Never invent a price, size, stock level or packaging.

See `docs/catalog-image-sources.csv` for the image route for every product.

## Known gaps (Dec 2026)
- 11 live images come from retailer listings in the original asset pack. Their permission is **not obtained**, and they should be replaced before launch. They are marked REPLACE in the sources sheet.
- UPCs recorded so far: Safi 6111070000174 and Hot Safi 6111070000198. Hot Safi should be confirmed by scanning the tin.
- 96 products are staged and waiting for Jamila's answers.

## Image quality standard (Dec 7 2026)
- All product images sit on pure white square canvases. Card tiles are white too (`--img:#FFFFFF`). Images use `object-fit: contain` and are never stretched.
- Re-processed images keep their filenames and are cache-busted with `IMGV` in `app.js`. Bump it whenever images change in place.
- **Commercial brands**: use clean manufacturer or authorized distributor shots that match the exact flavor, size and selling unit. Never use damaged cartons, tilted cans or AI-made versions.
- **Juntu Signature**: enhanced photos may fix wrinkles, light and perspective. They must keep the label, colour, texture and quantity, and Jamila must approve them before they are switched on.
- `docs/image-register.csv` records the source, permission or approval, quality and next action for every live image.

## Availability (owner page)
- `owner.html` is the owner's stock page. She signs in with a PIN, stored as the `OWNER_PIN` variable in Netlify. For each live product she taps **Available**, **Ask** or **Sold out**, and can optionally add a quantity, which only she sees.
- Changes save to Netlify Blobs (store `juntu-availability`) through `/api/availability` and show on the site right away.
- What customers see:
  - **Ask**, the default: "Subject to availability"; the store confirms items before packing the order.
  - **Available**: "Available".
  - **Sold out**: can't be added to the cart, and checkout rejects it on the server.
- If the storage service can't be reached, every product shows "Subject to availability" and sales are never blocked.
- `promote` no longer requires a stock count. Availability is managed on the owner page instead.

## Photos from the owner's shelf videos (Dec 10 2026)
- Jamila sent 8 shelf videos (Dec 8-9 2026). One frame per product was cropped (no retouching) and saved as `<name>-own-480/900/1600.webp`; the crops are archived in `docs/source-photos/videos/`.
- 12 ready products with confirmed price and size went live with these photos (JM-145, 152, 182, 193, 207, 214, 217, 218, 220, 223, 225, 226).
- 74 other products seen in the videos were added as `staged` with their photo and any shelf-label price in `owner_note`. They show first on `owner-review.html` under "From your videos", with the photo, so Jamila can say yes/no and give size and price.
- These are video frames (about 0.5 MP), so they are soft and keep the shelf behind the product. Replace them with still photos (one product, plain background) or authorized brand images when possible.
- Store tour video: `assets/video/juntu-store-tour-720.mp4` (720x1280, ~4.4 MB, compressed from Pape's 4K edit), shown in the yellow "Walk our aisles" section on the home page; it plays muted only while on screen, with a Sound on button.
- Dec 10 2026 (Pape): every product with a photo is shown in the shop even before Jamila confirms it, with a red "No price yet" label and a "Call to order" button, so she can see them on the demo. They can't be bought (no price, and checkout rejects price 0). This is `PREVIEW_UNCONFIRMED = True` in `tools/catalog.py`; set it to False and rebuild before the public launch. Online prices come from Jamila's price sheet and can be lower than the shelf label; that is intended.
