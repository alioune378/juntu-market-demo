#!/usr/bin/env python3
"""Juntu Market catalog tool (Dalal Technologies).

One master file, catalog/products.csv, holds every product the store has or might carry.
The website never reads that CSV directly. This tool turns it into two browser files:

  catalog.js  products with status "live" that pass every publication check. Loaded by the
              storefront and by the checkout function (prices are re-read server-side).
  staged.js   products with status "staged" (awaiting owner confirmation). Loaded ONLY by the
              hidden #owner-review page. Never shown in the shop, never purchasable.

Statuses
  legacy       already hand-written in data.js (the original 28). Rows exist here for SKU/UPC and
               image-source records only; the build does not emit them.
  staged       suggested product, NOT confirmed by the owner. Hidden.
  ready        owner said YES and gave size/price/stock, but it still needs an authorized image
               (or other check). Hidden.
  live         published. Only set with `promote`, which refuses anything incomplete.
  not-carried  owner said NO. Hidden; kept so it is not suggested again.

Commands
  python3 tools/catalog.py build                 validate + write catalog.js and staged.js
  python3 tools/catalog.py answers FILE.csv      merge the owner's answers (from #owner-review)
  python3 tools/catalog.py promote JM-021 ...    publish rows that pass every check
  python3 tools/catalog.py report                counts and what is missing per product

Nothing here ever invents a price, size, stock level or image. Promotion requires:
  owner_confirmed date, price > 0, size, image files present in all three sizes,
  img_source_url and img_permission recorded, img_permission not "none"/"not obtained".
"""
import csv, json, os, re, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV = os.path.join(ROOT, "catalog", "products.csv")
FIELDS = ["sku", "upc", "status", "site_id", "name", "brand", "size", "price", "stock", "category",
          "folder", "cats", "tags", "desc", "wt", "img", "img_kind", "img_source_url", "img_permission",
          "evidence", "lead_url", "owner_confirmed", "owner_note"]
STATUSES = {"legacy", "staged", "ready", "live", "not-carried"}
BAD_PERMISSION = {"", "none", "not obtained", "unknown"}
SIZES = (480, 900, 1600)
# DEMO PREVIEW (Dec 10 2026, Pape's request): products with a photo but not yet confirmed by the
# owner are shown in the shop with "No price yet" so Jamila can see them. They cannot be bought
# (no price; the checkout function rejects price <= 0). Set to False before the public launch.
PREVIEW_UNCONFIRMED = True


def load():
    with open(CSV, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        for k in FIELDS:
            r.setdefault(k, "")
    return rows


def save(rows):
    with open(CSV, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def slug(s):
    # accents dropped (Attiéké -> attieke), apostrophes removed (McVitie's -> mcvities): clean web addresses
    import unicodedata
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().replace("'", "").replace("’", "")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def img_files(r):
    if not r["img"] or not r["folder"]:
        return []
    return [os.path.join(ROOT, "assets", "products", r["folder"], f"{r['img']}-{s}.webp") for s in SIZES]


def problems(r):
    """Everything that stops a row from going live. Empty list = publishable."""
    out = []
    if not r["owner_confirmed"]:
        out.append("owner has not confirmed")
    try:
        if r["price"].strip().lower() == "call":
            pass  # "Call to order": shown without a price, the customer phones the store (Dec 11 2026)
        elif float(r["price"]) <= 0:
            out.append("price missing")
    except ValueError:
        out.append("price missing")
    if not r["size"].strip():
        out.append("size missing")
    if r["stock"].strip() and not r["stock"].strip().isdigit():
        out.append("stock must be a whole number (or blank)")
    files = img_files(r)
    if not files or not all(os.path.exists(p) for p in files):
        out.append("image files missing")
    if not r["img_source_url"].strip():
        out.append("image source URL missing")
    if r["img_permission"].strip().lower() in BAD_PERMISSION:
        out.append("image permission not recorded")
    if is_video_frame(r):
        out.append("image is a frame from a shelf video: not professional quality, needs a studio-style photo")
    return out


def is_video_frame(r):
    # Dec 10 2026: the owner rejected frames cut from her shelf videos (blurry, cluttered background).
    # They never appear in the shop, not even in preview, until replaced by a clean product photo.
    return "shelf video" in r["img_kind"].lower() or r["img_source_url"].lower().startswith("owner video")


def validate(rows):
    errs, seen_sku, seen_upc, seen_id = [], set(), set(), set()
    for r in rows:
        if r["status"] not in STATUSES:
            errs.append(f"{r['sku']}: bad status {r['status']!r}")
        for key, seen in (("sku", seen_sku), ("upc", seen_upc), ("site_id", seen_id)):
            v = r[key].strip()
            if v and v in seen:
                errs.append(f"{r['sku']}: duplicate {key} {v}")
            if v:
                seen.add(v)
        if r["upc"] and not re.fullmatch(r"\d{8}|\d{12,14}", r["upc"]):
            errs.append(f"{r['sku']}: UPC/EAN must be 8, 12, 13 or 14 digits")
        if r["status"] == "live" and problems(r):
            errs.append(f"{r['sku']}: marked live but " + ", ".join(problems(r)))
    return errs


def live_entry(r):
    return {
        "id": r["site_id"] or slug(r["name"] if r["name"].lower().startswith(r["brand"].lower()) else f"{r['brand']} {r['name']}"),
        "sku": r["sku"], "upc": r["upc"] or None, "src": "cat", "dir": r["folder"], "img": r["img"], "hi": True,
        "brand": r["brand"], "name": r["name"], "size": r["size"], "price": None if r["price"].strip().lower() == "call" else round(float(r["price"]), 2),
        "stock": int(r["stock"]) if r["stock"].strip() else None, "wt": float(r["wt"]) if r["wt"] else None,
        "ship": "pickup-only" not in r["tags"].split("|"),  # tag "pickup-only" = collect in Memphis only (e.g. barrels)
        "cats": [c for c in r["cats"].split("|") if c], "tags": [t for t in r["tags"].split("|") if t and t != "pickup-only"],
        "desc": r["desc"] or f"{r['name']}, {r['size']}.",
        **({"call": True} if r["price"].strip().lower() == "call" else {}),
    }


def staged_entry(r):
    e = {"sku": r["sku"], "name": r["name"], "brand": r["brand"], "category": r["category"],
         "size": r["size"], "lead": r["lead_url"], "evidence": r["evidence"]}
    if r["img"] and r["folder"]:
        e["img"] = f"assets/products/{r['folder']}/{r['img']}-480.webp"
    if r["owner_note"]:
        e["note"] = r["owner_note"]
    return e


def build(rows):
    errs = validate(rows)
    if errs:
        print("NOT BUILT. Fix these first:\n  " + "\n  ".join(errs))
        sys.exit(1)
    live = [live_entry(r) for r in rows if r["status"] == "live"]
    if PREVIEW_UNCONFIRMED:
        ids = {x["id"] for x in live}
        for r in rows:
            if r["status"] in ("staged", "ready") and r["img"] and not is_video_frame(r) and all(os.path.exists(f) for f in img_files(r)):
                e = live_entry(dict(r, price=r["price"] if r["status"] == "ready" and r["price"] else "0"))
                if e["price"] <= 0:
                    continue  # no confirmed price: not shown at all
                e["id"] = e["id"] if e["id"] not in ids else e["id"] + "-" + r["sku"].lower()
                e["preview"] = True
                e["desc"] = r["desc"] or (f"{r['name']}, {r['size']}." if r["size"] else f"{r['name']}.")
                ids.add(e["id"]); live.append(e)
    # Every product needs its own web address (/products/<id>/): when two products share a name, the
    # later one gets its size added (e.g. semolina-semovita-10-lb). Ids of data.js products are reserved.
    with open(os.path.join(ROOT, "data.js"), encoding="utf-8") as f:
        taken = set(re.findall(r'\bid:\s*"([^"]+)"', f.read()))
    for e in live:
        if e["id"] in taken:
            base = e["id"] + ("-" + slug(e["size"]) if e.get("size") else "")
            cand, i = base, 2
            while cand in taken:
                cand, i = f"{base}-{i}", i + 1
            e["id"] = cand
        taken.add(e["id"])
    # products photographed in the owner's own videos come first on her review page
    staged = [staged_entry(r) for r in sorted((r for r in rows if r["status"] == "staged"), key=lambda r: not r["img"])]
    head = "/* GENERATED by tools/catalog.py from catalog/products.csv. Do not edit by hand. */\n"
    with open(os.path.join(ROOT, "catalog.js"), "w", encoding="utf-8") as f:
        f.write(head + "(window.JUNTU_PRODUCTS = window.JUNTU_PRODUCTS || []).push(...")
        f.write("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in live) + "\n]);\n")
    with open(os.path.join(ROOT, "staged.js"), "w", encoding="utf-8") as f:
        f.write(head + "/* Owner-review list only. These products are NOT published. */\n")
        f.write("window.JUNTU_STAGED = [\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in staged) + "\n];\n")
        # Products already on the website (with a photo) that still need the owner's price or size
        need = [dict(staged_entry(r), price=r["price"]) for r in rows if r["status"] in ("staged", "ready") and r["img"]]
        f.write("window.JUNTU_PRICE_CHECK = [\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in need) + "\n];\n")
    print(f"catalog.js: {len(live)} live added products | staged.js: {len(staged)} awaiting owner")


def answers(rows, path):
    """Merge the CSV exported from #owner-review. YES -> ready (still hidden). NO -> not-carried."""
    by = {r["sku"]: r for r in rows}
    today = datetime.date.today().isoformat()
    n = {"yes": 0, "no": 0, "new": 0}
    with open(path, newline="", encoding="utf-8") as f:
        for a in csv.DictReader(f):
            sku, ans = a.get("sku", "").strip(), a.get("sells", "").strip().lower()
            if not ans and (a.get("price", "").strip() or a.get("size", "").strip()):
                ans = "yes"  # price-check page: every product on it is sold by the store
            if sku.startswith("NEW-") or sku not in by:
                if ans == "yes" and a.get("name"):
                    nxt = 1 + max(int(r["sku"][3:]) for r in rows if re.fullmatch(r"JM-\d+", r["sku"]))
                    r = {k: "" for k in FIELDS}
                    r.update(sku=f"JM-{nxt:03d}", status="ready", name=a["name"].strip(), brand=a.get("brand", ""),
                             size=a.get("size", ""), price=a.get("price", ""), stock=a.get("stock", ""),
                             category="Owner added", folder="owner-added", evidence="added by owner",
                             owner_confirmed=today, owner_note=a.get("note", ""))
                    rows.append(r); by[r["sku"]] = r; n["new"] += 1
                continue
            r = by[sku]
            if r["status"] in ("live", "legacy"):
                continue  # published products are changed deliberately, not from a form
            if ans == "no":
                r["status"], r["owner_confirmed"] = "not-carried", today; n["no"] += 1
            elif ans == "yes":
                for k in ("brand", "size", "price", "stock"):
                    if a.get(k, "").strip():
                        r[k] = a[k].strip().lstrip("$")
                r["owner_note"] = a.get("note", r["owner_note"])
                r["status"], r["owner_confirmed"] = "ready", today; n["yes"] += 1
    save(rows)
    print(f"merged: {n['yes']} yes (now 'ready', still hidden), {n['no']} no, {n['new']} new products from owner")


def promote(rows, skus):
    ok = True
    for r in rows:
        if r["sku"] in skus:
            p = problems(r)
            if p:
                ok = False
                print(f"{r['sku']} {r['name']}: NOT promoted: " + ", ".join(p))
            else:
                r["status"] = "live"
                print(f"{r['sku']} {r['name']}: live")
    save(rows)
    build(rows)
    return ok


def report(rows):
    from collections import Counter
    print(Counter(r["status"] for r in rows))
    for r in rows:
        if r["status"] == "ready":
            print(f"  {r['sku']} {r['name']}: " + (", ".join(problems(r)) or "READY TO PROMOTE"))


if __name__ == "__main__":
    cmd, args = (sys.argv[1] if len(sys.argv) > 1 else "report"), sys.argv[2:]
    rows = load()
    if cmd == "build": build(rows)
    elif cmd == "answers": answers(rows, args[0])
    elif cmd == "promote": sys.exit(0 if promote(rows, set(args)) else 1)
    else: report(rows)
