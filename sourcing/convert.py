"""Turn a ChatGPT links CSV (sku,product,source_page,image_url,match,notes) into a downloader batch.

Usage: python3 sourcing/convert.py CHATGPT.csv TRACKER.csv sourcing/batches/NAME.csv
Links found inside the notes are used too. SKUs already Published are skipped, and
category/brand overview pages (no single product) are dropped.
"""
import csv, re, sys
from urllib.parse import urlparse

SKIP_PAGE = re.compile(r"product-category|/collections/[^/]+/?$|toast\.(site|app)|/marques/|/brands/|nestle-cwa|sosagrin|/\d+--|ndibai-foods\.com/\d+-", re.I)
IMG = re.compile(r"\.(jpe?g|png|webp|avif)(\?|$)|/_ipx/|s3\.auchan|samsclubimages|/product/images/|wixstatic\.com/media", re.I)

src, tracker, out = sys.argv[1:4]
done = {r["sku"] for r in csv.DictReader(open(tracker, encoding="utf-8-sig")) if r["status"] == "Published"}
rows, skipped = [], []
for r in csv.DictReader(open(src, encoding="utf-8-sig")):
    s = (r.get("sku") or "").strip()
    if not s:
        continue
    if s in done:
        skipped.append(s)
        continue
    urls = [u.rstrip(".,;)") for u in re.findall(r"https?://\S+", r.get("notes", ""))]
    imgs = [r["image_url"]] if r.get("image_url") else []
    pages = [r["source_page"]] if r.get("source_page") else []
    for u in urls:
        (imgs if IMG.search(u) else pages).append(u)
    pages = [p for p in dict.fromkeys(pages) if not SKIP_PAGE.search(p) and urlparse(p).path.strip("/")]
    imgs = list(dict.fromkeys(imgs))
    if imgs or pages:
        rows.append({"sku": s, "source_page": " ".join(pages), "image_url": " ".join(imgs), "notes": r.get("match", "")})
with open(out, "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=["sku", "source_page", "image_url", "notes"])
    w.writeheader()
    w.writerows(rows)
print(f"{len(rows)} SKUs with links -> {out}; skipped already published: {skipped}")
