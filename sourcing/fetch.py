"""Download candidate product photos for review (runs in GitHub Actions).

Reads each new batch in sourcing/batches/*.csv (ChatGPT report format: sku,
source_page, image_url) and saves up to 6 candidates per SKU as
sourcing/out/<SKU>/<batch>-<n>.<ext>, plus sourcing/out/reports/<batch>.csv.
Nothing here is published to the site; every image is reviewed by hand first.
"""
import csv, hashlib, html, json, os, re, sys
from urllib.parse import urljoin, urlparse
import requests

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36")
S = requests.Session()
S.headers.update({"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9,fr;q=0.8"})
OUT = "sourcing/out"
MAX = 6


def page_images(url):
    found, note = [], ""
    try:
        r = S.get(url, timeout=25)
        note = f"page {r.status_code}"
        if r.ok:
            t = r.text
            for m in re.finditer(r'<meta\b[^>]*>', t, re.I):
                tag = m.group(0)
                k = re.search(r'(?:property|name)\s*=\s*["\']([^"\']+)', tag, re.I)
                c = re.search(r'content\s*=\s*["\']([^"\']+)', tag, re.I)
                if k and c and k.group(1).lower() in ("og:image", "og:image:secure_url", "twitter:image", "twitter:image:src"):
                    found.append(urljoin(url, html.unescape(c.group(1))))
            for m in re.finditer(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', t, re.I | re.S):
                try:
                    data = json.loads(m.group(1))
                except Exception:
                    continue
                stack = [data]
                while stack:
                    d = stack.pop()
                    if isinstance(d, list):
                        stack += d
                    elif isinstance(d, dict):
                        img = d.get("image")
                        if isinstance(img, str):
                            found.append(urljoin(url, img))
                        elif isinstance(img, list):
                            found += [urljoin(url, i if isinstance(i, str) else i.get("url", "")) for i in img]
                        elif isinstance(img, dict) and img.get("url"):
                            found.append(urljoin(url, img["url"]))
                        stack += [v for v in d.values() if isinstance(v, (dict, list))]
    except Exception as e:
        note = f"page error {type(e).__name__}"
    if "/products/" in urlparse(url).path:
        try:
            j = S.get(url.split("?")[0].rstrip("/") + ".json", timeout=25)
            if j.ok:
                for im in j.json().get("product", {}).get("images", []):
                    found.append(im.get("src", ""))
                note += " +shopify"
        except Exception:
            pass
    return [f for f in found if f], note


def fix(u):
    if u.startswith("//"):
        u = "https:" + u
    # Shopify: ask for the large original rather than a thumbnail
    u = re.sub(r'_(\d+x\d*|\d*x\d+)(\.\w+)(\?|$)', r'\2\3', u)
    u = re.sub(r'([?&])width=\d+', r'\1width=2000', u)
    return u


def rows_of(path):
    """Accept ChatGPT's report format or ours; group all links per SKU."""
    out = {}
    for r in csv.DictReader(open(path, encoding="utf-8-sig")):
        sku = (r.get("sku") or "").strip()
        if not sku:
            continue
        d = out.setdefault(sku, {"imgs": [], "pages": []})
        for k in ("image_url", "image_urls", "direct_image_url"):
            d["imgs"] += (r.get(k) or "").split()
        for k in ("source_page", "pages", "product_page", "known_link"):
            d["pages"] += (r.get(k) or "").split()
    return out


def fetch_batch(path, name):
    report = []
    for sku, row in rows_of(path).items():
        cands, notes = list(row["imgs"]), []
        for p in row["pages"]:
            imgs, n = page_images(p)
            cands += imgs
            notes.append(f"{urlparse(p).netloc}: {n}, {len(imgs)} imgs")
        seen, hashes, saved = set(), set(), 0
        d = os.path.join(OUT, sku)
        ref = row["pages"][0] if row["pages"] else ""
        for u in cands:
            u = fix(u)
            if u in seen or saved >= MAX:
                continue
            seen.add(u)
            try:
                r = S.get(u, timeout=30, headers={"Referer": ref or u})
                ct = r.headers.get("content-type", "")
                if not r.ok or "image" not in ct or len(r.content) < 8000:
                    continue
                h = hashlib.sha1(r.content).hexdigest()
                if h in hashes:
                    continue
                hashes.add(h)
                ext = {"image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif"}.get(ct.split(";")[0], "jpg")
                os.makedirs(d, exist_ok=True)
                saved += 1
                fn = f"{name}-{saved}.{ext}"
                open(os.path.join(d, fn), "wb").write(r.content)
                report.append({"sku": sku, "file": f"{sku}/{fn}", "image_url": u, "bytes": len(r.content), "notes": ""})
            except Exception:
                continue
        print(name, sku, saved, "; ".join(notes), flush=True)
        if not saved:
            report.append({"sku": sku, "file": "", "image_url": "", "bytes": 0, "notes": "; ".join(notes)})
    with open(os.path.join(OUT, "reports", name + ".csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["sku", "file", "image_url", "bytes", "notes"])
        w.writeheader()
        w.writerows(report)


def main():
    """Process every batch in sourcing/batches/ that has no report yet (each batch runs once)."""
    os.makedirs(os.path.join(OUT, "reports"), exist_ok=True)
    for fn in sorted(os.listdir("sourcing/batches")):
        name = os.path.splitext(fn)[0]
        if fn.endswith(".csv") and not os.path.exists(os.path.join(OUT, "reports", name + ".csv")):
            fetch_batch(os.path.join("sourcing/batches", fn), name)


if __name__ == "__main__":
    sys.exit(main())
