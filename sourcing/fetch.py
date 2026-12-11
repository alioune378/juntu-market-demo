"""Download candidate product photos for review (runs in GitHub Actions).

Reads sourcing/candidates.csv (sku, image_urls, pages) and saves up to 6
candidate images per SKU in sourcing/out/<SKU>/, plus sourcing/out/report.csv.
Nothing here is published to the site; every image is reviewed by hand first.
"""
import csv, html, json, os, re, sys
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


def main():
    os.makedirs(OUT, exist_ok=True)
    report = []
    for row in csv.DictReader(open("sourcing/candidates.csv", encoding="utf-8")):
        sku = row["sku"]
        cands, notes = [], []
        cands += row["image_urls"].split()
        for p in row["pages"].split():
            imgs, n = page_images(p)
            cands += imgs
            notes.append(f"{urlparse(p).netloc}: {n}, {len(imgs)} imgs")
        seen, saved = set(), 0
        d = os.path.join(OUT, sku)
        for u in cands:
            u = fix(u)
            if u in seen or saved >= MAX:
                continue
            seen.add(u)
            try:
                r = S.get(u, timeout=30, headers={"Referer": row["pages"].split()[0] if row["pages"] else u})
                ct = r.headers.get("content-type", "")
                if not r.ok or "image" not in ct or len(r.content) < 8000:
                    continue
                ext = {"image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif"}.get(ct.split(";")[0], "jpg")
                os.makedirs(d, exist_ok=True)
                saved += 1
                fn = f"{saved}.{ext}"
                open(os.path.join(d, fn), "wb").write(r.content)
                report.append({"sku": sku, "file": f"{sku}/{fn}", "image_url": u, "bytes": len(r.content)})
            except Exception:
                continue
        print(sku, saved, "; ".join(notes), flush=True)
        if not saved:
            report.append({"sku": sku, "file": "", "image_url": "", "bytes": 0})
    with open(os.path.join(OUT, "report.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["sku", "file", "image_url", "bytes"])
        w.writeheader()
        w.writerows(report)


if __name__ == "__main__":
    sys.exit(main())
