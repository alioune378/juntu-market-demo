#!/usr/bin/env python3
"""Publish a verified product photo and keep the image sourcing tracker up to date.

Tracker: docs/image-sourcing-tracker.csv, one row per SKU that needed a photo (171).
Statuses (fixed list):
  Published                      live on the site
  Verified and ready             checked and approved, not yet on the site
  Acceptable packaging variation approved but not live (newer pack or regional label; same
                                 brand, product, flavor and size). Once live it becomes Published
                                 with match = "packaging variation".
  Needs replacement              candidates found but rejected (reason in notes)
  Not yet sourced                no candidate found yet

Commands
  python3 tools/photo_publish.py publish SKU IMAGE_FILE FOLDER SOURCE_URL [--variation] [--note TEXT]
      Trims the white margin, centres the product on a white square (product = 86% of the side),
      writes the 480/900/1600 WebP files the site uses, points catalog/products.csv at them and
      marks the tracker row Published. Refuses images whose product area is under 500 px on its
      long side (too soft at 1600 px) unless --force is given.
      --owner marks it as Jamila's own photo (from the owner checklist).
  python3 tools/photo_publish.py status SKU STATUS [--note TEXT] [--candidate PATH] [--source URL]
  python3 tools/photo_publish.py summary

After publishing, run: python3 tools/catalog.py build
"""
import csv, datetime, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOG = os.path.join(ROOT, "catalog", "products.csv")
TRACKER = os.path.join(ROOT, "docs", "image-sourcing-tracker.csv")
TFIELDS = ["sku", "product", "brand", "size", "category", "photo_type", "status", "match",
           "site_image", "source_page_or_image_url", "candidate_file", "notes", "updated"]
STATUSES = ["Published", "Verified and ready", "Acceptable packaging variation",
            "Needs replacement", "Not yet sourced"]
MIN_PRODUCT_PX = 500


def read(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write(path, rows, fields):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def today():
    return datetime.date.today().isoformat()


def square(path):
    im = Image.open(path)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, "white")
        bg.paste(im, mask=im.split()[3])
        im = bg
    im = im.convert("RGB")
    # Background = the colour shared by the four corners. A plain light background (e.g. light
    # grey studio sweep) is flattened to pure white so every product sits on the same white.
    w, h = im.size
    corners = [im.getpixel(p) for p in ((2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3))]
    bg = tuple(sorted(c[i] for c in corners)[1] for i in range(3))
    plain = all(max(abs(c[i] - bg[i]) for i in range(3)) < 10 for c in corners) and min(bg) > 200
    if plain and bg != (255, 255, 255):
        from PIL import ImageChops
        diff = ImageChops.difference(im, Image.new("RGB", im.size, bg)).convert("L")
        mask = diff.point(lambda v: 255 if v < 9 else 0)
        im.paste((255, 255, 255), mask=mask)
    box = im.convert("L").point(lambda v: 255 if v < 242 else 0).getbbox() or (0, 0, *im.size)
    im = im.crop(box)
    side = int(max(im.size) / 0.86)
    sq = Image.new("RGB", (side, side), "white")
    sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    return sq, max(im.size)


def set_tracker(sku, **kw):
    rows = read(TRACKER)
    for r in rows:
        if r["sku"] == sku:
            for k, v in kw.items():
                if v is not None:
                    r[k] = v
            r["updated"] = today()
            break
    else:
        sys.exit(f"{sku} is not in the tracker")
    write(TRACKER, rows, TFIELDS)


def publish(sku, file, folder, source, variation=False, note=None, force=False, owner=False):
    cat = read(CATALOG)
    row = next((r for r in cat if r["sku"] == sku), None)
    if not row:
        sys.exit(f"{sku} not in catalog")
    sq, px = square(file)
    if px < MIN_PRODUCT_PX and not force:
        sys.exit(f"{sku}: product area only {px}px (< {MIN_PRODUCT_PX}); find a larger photo")
    name = re.sub(r"[^a-z0-9]+", "-", f"{row['name']} {row['size']}".lower()).strip("-")[:48] + "-photo"
    d = os.path.join(ROOT, "assets", "products", folder)
    os.makedirs(d, exist_ok=True)
    for z in (480, 900, 1600):
        sq.resize((z, z), Image.LANCZOS).save(os.path.join(d, f"{name}-{z}.webp"), quality=86, method=6)
    row.update(folder=folder, img=name,
               img_kind=("owner photo (taken by Jamila for the website, background cleaned to white)" if owner else
                         "brand product image (web listing)" + (", newer/regional pack" if variation else "")),
               img_source_url=source,
               img_permission=(f"owner supplied for this website, {today()}" if owner else
                               f"web product photo sourced at Pape Sene's request (Dalal Technologies), {today()}"))
    write(CATALOG, cat, list(cat[0].keys()))
    set_tracker(sku, status="Published", match="owner photo" if owner else "packaging variation" if variation else "exact",
                site_image=f"assets/products/{folder}/{name}-900.webp",
                source_page_or_image_url=source, notes=note)
    print(f"{sku}: published as {folder}/{name} (product {px}px)")


def summary():
    rows = read(TRACKER)
    for s in STATUSES:
        print(f"{s:32} {sum(r['status'] == s for r in rows)}")
    print(f"{'TOTAL':32} {len(rows)}")


if __name__ == "__main__":
    a = sys.argv[1:]
    def opt(flag):
        if flag in a:
            i = a.index(flag); v = a[i + 1]; del a[i:i + 2]; return v
    if not a:
        sys.exit(__doc__)
    cmd = a.pop(0)
    if cmd == "publish":
        note, var, force, own = opt("--note"), "--variation" in a, "--force" in a, "--owner" in a
        a = [x for x in a if x not in ("--variation", "--force", "--owner")]
        publish(a[0], a[1], a[2], a[3], var, note, force, own)
    elif cmd == "status":
        note, cand, src = opt("--note"), opt("--candidate"), opt("--source")
        if a[1] not in STATUSES:
            sys.exit(f"status must be one of {STATUSES}")
        set_tracker(a[0], status=a[1], notes=note, candidate_file=cand, source_page_or_image_url=src)
    elif cmd == "summary":
        summary()
    else:
        sys.exit(__doc__)
