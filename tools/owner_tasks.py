#!/usr/bin/env python3
"""Build owner-tasks.js: the one-product-at-a-time checklist for Jamila (owner-tasks.html).

Each task is one product with only what is still missing: a photo, a size and/or a price.
Edit the SKU lists below, then run:  python3 tools/owner_tasks.py
Her answers come back as a CSV in the same format as owner-review.html, so they merge with
`python3 tools/catalog.py answers FILE.csv`; her photos go through tools/photo_publish.py.
"""
import csv, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Photos only Jamila can take (local packs, single cubes, unknown brand/size). "asked" = already
# requested on WhatsApp on Dec 11 2026, so the page says she may skip it if already sent.
PHOTO = ["JM-271", "JM-272", "JM-275", "JM-243", "JM-244", "JM-295", "JM-299", "JM-268", "JM-269", "JM-305", "JM-296",
         # retakes (Dec 11 2026): cubes too small in the frame, Joker pack cut off, green tea shown as 5 boxes
         "JM-187", "JM-188", "JM-189", "JM-190", "JM-191", "JM-196", "JM-264"]
ASKED = ["JM-153", "JM-149", "JM-239", "JM-201", "JM-211", "JM-212", "JM-238", "JM-130", "JM-220", "JM-151",
         "JM-237", "JM-152", "JM-279", "JM-150", "JM-266", "JM-168", "JM-156", "JM-157"]
SINGLE = {"JM-187", "JM-188", "JM-189", "JM-190", "JM-191"}
HINTS = {
    "JM-196": "Take it again showing the WHOLE pack, a little further away.",
    "JM-264": "Take it again with ONE box only.",
    "JM-279": "Show the front of the box. Is it 20 tea bags, 170 g?",
    "JM-156": "Show the kuli kuli the way you sell it (sticks, balls or pieces).",
    "JM-235": "Two sizes of Carotino: take this one and write its size.",
    "JM-236": "Two sizes of Carotino: take the other one and write its size.",
    "JM-157": "Put the sodas you sell together in one photo.",
    "JM-266": "Show one tub of your homemade paste.",
    # Dec 15 2026: packs where we can't tell which one she sells. Her photo answers it.
    "JM-257": "Zwan: is it BEEF or BEEF TASTE? Show the front of the can.",
    "JM-201": "Knorr: show the one you sell (cube, powder or bottle) with the size.",
    "JM-205": "Chocopain 1 kg: show the big tub with the lid.",
    "JM-204": "Chocopain 500 g: show the small tub.",
    "JM-195": "Adja 1 kg: show the big bag.",
    "JM-281": "Do Ghazal red: show the box. Is it loose tea or tea bags?",
    "JM-311": "Flecha: show the box. Is it 100 g or 200 g?",
    "JM-261": "TUC: show the 400 g pack you sell.",
    "JM-248": "Show the whole Zulka bag (white sugar, 6 lb).",
    "JM-269": "Show the front of the bag.",
    "JM-158": "Show the meat the way you sell it, in a tray or bag.",
    "JM-159": "Show the meat the way you sell it, in a tray or bag.",
    "JM-160": "Show the meat the way you sell it, in a tray or bag.",
    "JM-161": "Show it the way you sell it, in a tray or bag.",
    "JM-162": "Show the fish the way you sell it.",
    "JM-310": "Show the fish the way you sell it.",
    "JM-157": "Put the sodas you sell together in one photo.",
}


def main():
    cat = {r["sku"]: r for r in csv.DictReader(open(os.path.join(ROOT, "catalog", "products.csv"), encoding="utf-8"))}

    def price_ok(r):
        try:
            return float(r["price"]) > 0
        except ValueError:
            return False

    def shelf_img(r):
        m = re.search(r"video frame kept for records: ([^\s|]+)", r["evidence"] + " " + r["owner_note"])
        if m:
            for z in (480, 900):
                p = f"assets/products/{m.group(1)}-{z}.webp"
                if os.path.exists(os.path.join(ROOT, p)):
                    return p
        if r["img"] and r["folder"]:
            p = f"assets/products/{r['folder']}/{r['img']}-480.webp"
            if os.path.exists(os.path.join(ROOT, p)):
                return p
        return ""

    tasks = {}

    def add(sku, need):
        r = cat[sku]
        t = tasks.setdefault(sku, {"sku": sku, "name": r["name"], "brand": r["brand"], "size": r["size"],
                                   "price": r["price"] if price_ok(r) else "", "img": shelf_img(r),
                                   "photo": False, "askSize": False, "askPrice": False, "asked": False, "hint": ""})
        if need == "photo":
            t["photo"] = True
        if need == "size":
            t["askSize"] = True
        if need == "price":
            t["askPrice"] = t["askSize"] = True

    # 1. Products on her shelf with no price yet (status staged but seen in her own videos)
    for r in cat.values():
        if r["status"] == "staged" and "owner's shelf video" in r["evidence"]:
            add(r["sku"], "price")
    for r in cat.values():
        if r["status"] == "legacy" and not price_ok(r):
            add(r["sku"], "price")
    # 2. Priced but no size
    for r in cat.values():
        if r["status"] in ("ready", "live") and not r["size"].strip():
            add(r["sku"], "size")
    # 3. Photos. Skipped once the product already has a real photo (Pape sourced it or Jamila sent it),
    # i.e. anything but a designed card or a shelf-video frame (Dec 15 2026).
    def has_photo(sku):
        k = cat[sku]["img_kind"].lower()
        return bool(k) and not k.startswith("designed product card") and "shelf video" not in k
    # Branded packs with a known size: Pape finds these online instead (Dec 15 2026).
    ONLINE = {"JM-244", "JM-299", "JM-268", "JM-189"}
    for s in PHOTO:
        if s in ONLINE:
            continue
        if not has_photo(s):
            add(s, "photo")
    for s in ASKED:
        if s in ONLINE:
            continue
        if not has_photo(s):
            add(s, "photo")
            tasks[s]["asked"] = True
    kinds = {t["sku"]: t["photo_type"] for t in csv.DictReader(open(os.path.join(ROOT, "docs", "image-sourcing-tracker.csv"), encoding="utf-8"))}
    UNCLEAR = {"JM-257", "JM-201", "JM-205", "JM-204", "JM-195", "JM-281", "JM-311", "JM-261", "JM-248"}
    # Every product still showing a placeholder card or a shelf-video frame needs her photo (Dec 15 2026).
    for r in cat.values():
        k = r["img_kind"].lower()
        # Only what she alone can show: loose/fresh/bulk items, and packs where we can't tell which one she
        # sells. Branded packs with a known size are sourced online by Pape instead (Dec 15 2026).
        if r["status"] in ("live", "ready") and (k.startswith("designed product card") or "shelf video" in k) and r["sku"] not in tasks \
                and (kinds.get(r["sku"]) == "item itself" or r["sku"] in UNCLEAR):
            add(r["sku"], "photo")
    for s, t in tasks.items():
        t["hint"] = HINTS.get(s) or ("Take it again much closer: the cube should fill most of the screen." if s in SINGLE else "")

    order = sorted(tasks.values(), key=lambda t: (not t["askPrice"], not t["askSize"], t["asked"], t["sku"]))
    with open(os.path.join(ROOT, "owner-tasks.js"), "w", encoding="utf-8") as f:
        f.write("/* Generated by tools/owner_tasks.py. Do not edit by hand. */\n")
        f.write("window.JUNTU_TASKS = " + json.dumps(order, ensure_ascii=False, indent=0) + ";\n")
    n = len(order)
    print(f"owner-tasks.js: {n} products | photo {sum(t['photo'] for t in order)} | size {sum(t['askSize'] for t in order)} "
          f"| price {sum(t['askPrice'] for t in order)} | already asked {sum(t['asked'] for t in order)}")


if __name__ == "__main__":
    main()
