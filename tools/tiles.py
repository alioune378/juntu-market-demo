#!/usr/bin/env python3
"""Designed product cards for products that have a confirmed price but no clean pack photo yet.

Original artwork by Dalal Technologies: product name, brand, size and a simple pack-shape icon on a
department colour. It never imitates the real packaging. When a clean photo arrives, the row's img
fields are switched to the photo and the card is no longer used.

  python3 tools/tiles.py            make cards for every priced product whose only photo is a video frame
"""
import os, re, sys, textwrap
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
import catalog as c

ROOT = c.ROOT
OUT = os.path.join(ROOT, "assets", "products", "cards")
ARCHIVO = os.path.join(ROOT, "assets", "fonts", "ArchivoBlack.woff")
DMSANS = os.path.join(ROOT, "assets", "fonts", "DMSans-var.woff")
INK = (20, 20, 20)
# department palettes: (background, accent) — muted tints of the store's red / yellow / green / ink
PAL = {
    "Spices & seasonings": ((246, 226, 220), (200, 41, 47)),
    "Breakfast, tea & milk": ((236, 231, 221), (8, 124, 54)),
    "Pasta & couscous": ((248, 234, 196), (196, 132, 8)),
    "Traditional ingredients": ((222, 234, 222), (8, 124, 54)),
    "Canned foods": ((233, 228, 236), (78, 52, 120)),
    "Canned & packaged": ((233, 228, 236), (78, 52, 120)),
    "Fresh & other": ((223, 236, 226), (8, 124, 54)),
    "Flours & fufu": ((246, 238, 220), (160, 110, 40)),
    "Spreads": ((243, 228, 214), (140, 70, 30)),
    "Snacks": ((248, 234, 196), (200, 41, 47)),
}
DEFAULT = ((240, 236, 228), (20, 20, 20))


def shape(name, size):
    n = f"{name} {size}".lower()
    for key, words in [("bottle", "bottle|sauce|arôme|arome|maggi seasoning|ml"), ("can", "can|canned|luncheon|beanz|mackerel|sardine|tin|milo|ovaltine|cerelac|milk powder|mudhish"),
                       ("jar", "jar|mayonnaise|moutarde|paste|nutella|chocopain|egusi|honey"), ("tea", "tea|thé|the |infusion|tea bags|coffee|café"),
                       ("box", "box|crackers|digestives|bicarbonate|custard|sachets|couscous box"), ("tub", "tub"), ("fresh", "fresh|pepper|garden egg|fish")]:
        if re.search(words, n):
            return key
    return "bag"


def icon(d, kind, cx, cy, s, col):
    w = max(6, int(s * 0.045))
    if kind == "can":
        d.rounded_rectangle([cx - s*.32, cy - s*.42, cx + s*.32, cy + s*.42], radius=int(s*.06), outline=col, width=w)
        d.line([cx - s*.32, cy - s*.30, cx + s*.32, cy - s*.30], fill=col, width=w); d.line([cx - s*.32, cy + s*.30, cx + s*.32, cy + s*.30], fill=col, width=w)
    elif kind == "jar":
        d.rounded_rectangle([cx - s*.26, cy - s*.46, cx + s*.26, cy - s*.30], radius=int(s*.03), outline=col, width=w)
        d.rounded_rectangle([cx - s*.34, cy - s*.30, cx + s*.34, cy + s*.44], radius=int(s*.12), outline=col, width=w)
    elif kind == "bottle":
        d.rectangle([cx - s*.08, cy - s*.48, cx + s*.08, cy - s*.36], outline=col, width=w)
        d.polygon([(cx - s*.08, cy - s*.36), (cx + s*.08, cy - s*.36), (cx + s*.22, cy - s*.14), (cx + s*.22, cy + s*.46), (cx - s*.22, cy + s*.46), (cx - s*.22, cy - s*.14)], outline=col, width=w)
    elif kind in ("box", "tea"):
        d.rectangle([cx - s*.36, cy - s*.30, cx + s*.36, cy + s*.40], outline=col, width=w)
        d.line([cx - s*.36, cy - s*.12, cx + s*.36, cy - s*.12], fill=col, width=w)
        if kind == "tea":
            d.arc([cx - s*.14, cy - s*.02, cx + s*.14, cy + s*.26], 0, 180, fill=col, width=w)
            d.line([cx - s*.14, cy + s*.12, cx + s*.14, cy + s*.12], fill=col, width=w)
    elif kind == "tub":
        d.polygon([(cx - s*.38, cy - s*.20), (cx + s*.38, cy - s*.20), (cx + s*.30, cy + s*.38), (cx - s*.30, cy + s*.38)], outline=col, width=w)
        d.rectangle([cx - s*.42, cy - s*.30, cx + s*.42, cy - s*.20], outline=col, width=w)
    elif kind == "fresh":
        d.ellipse([cx - s*.30, cy - s*.24, cx + s*.30, cy + s*.40], outline=col, width=w)
        d.line([cx, cy - s*.24, cx + s*.10, cy - s*.44], fill=col, width=w)
    else:  # bag
        d.polygon([(cx - s*.30, cy - s*.40), (cx + s*.30, cy - s*.40), (cx + s*.36, cy + s*.44), (cx - s*.36, cy + s*.44)], outline=col, width=w)
        d.line([cx - s*.30, cy - s*.28, cx + s*.30, cy - s*.28], fill=col, width=w)


def card(r, path_base):
    S = 1600
    bg, acc = PAL.get(r["category"], DEFAULT)
    im = Image.new("RGB", (S, S), bg)
    d = ImageDraw.Draw(im)
    M = 120
    small = ImageFont.truetype(DMSANS, 46)
    small.set_variation_by_axes([700]) if hasattr(small, "set_variation_by_axes") else None
    # top: department label
    d.text((M, M), (r["category"] or "Juntu Market").upper(), font=small, fill=acc)
    d.line([M, M + 74, M + 140, M + 74], fill=acc, width=8)
    # pack icon, top right
    icon(d, shape(r["name"], r["size"]), S - M - 190, M + 230, 380, acc)
    # product name, large, wrapped
    name = re.sub(r"\s*\((.*?)\)", r" — \1", r["name"]).strip()
    for fs in (150, 132, 116, 100, 88):
        f = ImageFont.truetype(ARCHIVO, fs)
        wrap = max(8, int((S - 2 * M) / (fs * 0.62)))
        lines = textwrap.wrap(name, wrap)
        if len(lines) <= 4:
            break
    y = 760 - (len(lines) - 1) * fs * 0.55
    for ln in lines:
        d.text((M, y), ln, font=f, fill=INK)
        y += fs * 1.08
    brand = r["brand"].strip()
    if brand and brand.lower() not in name.lower():
        d.text((M, y + 20), brand, font=ImageFont.truetype(DMSANS, 56), fill=(70, 70, 70))
    # bottom: white shelf tag with size, 2px-ink-outline signature
    tag_h = 190
    d.rectangle([M, S - M - tag_h, S - M, S - M], fill=(255, 255, 255), outline=INK, width=8)
    size = r["size"].strip() or "Ask in store"
    d.text((M + 50, S - M - tag_h + 48), size, font=ImageFont.truetype(ARCHIVO, 84), fill=INK)
    mark = "JUNTU MARKET"
    mf = ImageFont.truetype(ARCHIVO, 44)
    tw = d.textlength(mark, font=mf)
    d.text((S - M - 50 - tw, S - M - tag_h + 72), mark, font=mf, fill=acc)
    for w in c.SIZES:
        im.resize((w, w), Image.LANCZOS).save(f"{path_base}-{w}.webp", quality=88, method=6)


def main():
    os.makedirs(OUT, exist_ok=True)
    rows = c.load()
    n = 0
    for r in rows:
        no_photo = not r["img"] or not all(os.path.exists(f) for f in c.img_files(r))
        if (c.is_video_frame(r) or no_photo) and r["price"].strip() and r["status"] in ("ready", "staged") and r["folder"] != "cards":
            slug = f"{r['sku'].lower()}-{c.slug(r['name'])[:40]}"
            card(r, os.path.join(OUT, slug))
            if r["img"]:
                r["evidence"] = (r["evidence"] + " | " if r["evidence"] else "") + f"previous image kept for records: {r['folder']}/{r['img']}"
            r["folder"], r["img"] = "cards", slug
            r["img_kind"] = "designed product card (no photo yet)"
            r["img_source_url"] = "tools/tiles.py (original artwork, Dec 10 2026)"
            r["img_permission"] = "Dalal Technologies original artwork"
            n += 1
    c.save(rows)
    print(f"{n} product cards made in assets/products/cards/")


if __name__ == "__main__":
    main()
