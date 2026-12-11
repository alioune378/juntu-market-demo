"""Cut Jamila's phone photos (product on a table) out onto pure white squares with OpenCV GrabCut.
cutout(): automatic. cutout_rect(): hand-set product box (fractions of the photo). cutout_colored():
for bright wrappers (bouillon cubes) - drops grey shadow. Then publish with tools/photo_publish.py --owner."""
import cv2, numpy as np, sys, os
def cutout(path, iters=6):
    img = cv2.imread(path); H, W = img.shape[:2]
    k = 900 / max(H, W); sm = cv2.resize(img, (int(W*k), int(H*k)), interpolation=cv2.INTER_AREA)
    h, w = sm.shape[:2]
    # rough product box: pixels that differ from the background colour sampled on the borders
    lab = cv2.cvtColor(sm, cv2.COLOR_BGR2LAB).astype(np.float32)
    border = np.concatenate([lab[:8].reshape(-1,3), lab[-8:].reshape(-1,3), lab[:, :8].reshape(-1,3), lab[:, -8:].reshape(-1,3)])
    d = np.min(np.stack([np.linalg.norm(lab - c, axis=2) for c in border[::max(1, len(border)//40)]]), axis=0)
    fg = (d > 18).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5,5),np.uint8))
    n, lbl, st, _ = cv2.connectedComponentsWithStats(fg)
    i = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]) if n > 1 else 0
    x, y, bw, bh = st[i, :4] if n > 1 else (int(w*.1), int(h*.1), int(w*.8), int(h*.8))
    pad = 12; rect = (max(1, x-pad), max(1, y-pad), min(w-2, bw+2*pad), min(h-2, bh+2*pad))
    mask = np.zeros((h, w), np.uint8); bgd = np.zeros((1,65)); fgd = np.zeros((1,65))
    cv2.grabCut(sm, mask, rect, bgd, fgd, iters, cv2.GC_INIT_WITH_RECT)
    m = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
    n, lbl, st, _ = cv2.connectedComponentsWithStats(m)
    if n > 1: m = np.where(lbl == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7,7),np.uint8))
    # fill holes
    ff = m.copy(); cv2.floodFill(ff, np.zeros((h+2, w+2), np.uint8), (0,0), 255); m = m | cv2.bitwise_not(ff)
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR)
    m = cv2.GaussianBlur(m, (5,5), 0)
    a = m.astype(np.float32)[..., None] / 255
    out = (img.astype(np.float32) * a + 255 * (1 - a)).astype(np.uint8)
    ys, xs = np.where(m > 128); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    crop = out[y0:y1+1, x0:x1+1]
    side = int(max(crop.shape[:2]) / 0.86); sq = np.full((side, side, 3), 255, np.uint8)
    oy, ox = (side - crop.shape[0]) // 2, (side - crop.shape[1]) // 2
    sq[oy:oy+crop.shape[0], ox:ox+crop.shape[1]] = crop
    return sq, max(crop.shape[:2])
if __name__ == "__main__":
    for p in sys.argv[2:]:
        sq, px = cutout(p); cv2.imwrite(os.path.join(sys.argv[1], os.path.basename(p)), sq); print(os.path.basename(p), px)

def cutout_rect(path, fr, iters=8):
    """Same as cutout() but with a hand-set product box (fractions x0,y0,x1,y1 of the photo)."""
    img = cv2.imread(path); H, W = img.shape[:2]
    k = 900 / max(H, W); sm = cv2.resize(img, (int(W*k), int(H*k)), interpolation=cv2.INTER_AREA); h, w = sm.shape[:2]
    x0, y0, x1, y1 = fr; rect = (int(x0*w), int(y0*h), int((x1-x0)*w), int((y1-y0)*h))
    mask = np.zeros((h, w), np.uint8); bgd = np.zeros((1,65)); fgd = np.zeros((1,65))
    cv2.grabCut(sm, mask, rect, bgd, fgd, iters, cv2.GC_INIT_WITH_RECT)
    m = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
    n, lbl, st, _ = cv2.connectedComponentsWithStats(m)
    if n > 1: m = np.where(lbl == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9,9),np.uint8))
    ff = m.copy(); cv2.floodFill(ff, np.zeros((h+2, w+2), np.uint8), (0,0), 255); m = m | cv2.bitwise_not(ff)
    m = cv2.GaussianBlur(cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR), (5,5), 0)
    a = m.astype(np.float32)[..., None] / 255
    out = (img.astype(np.float32) * a + 255 * (1 - a)).astype(np.uint8)
    ys, xs = np.where(m > 128); X0, X1, Y0, Y1 = xs.min(), xs.max(), ys.min(), ys.max()
    crop = out[Y0:Y1+1, X0:X1+1]
    side = int(max(crop.shape[:2]) / 0.86); sq = np.full((side, side, 3), 255, np.uint8)
    oy, ox = (side - crop.shape[0]) // 2, (side - crop.shape[1]) // 2
    sq[oy:oy+crop.shape[0], ox:ox+crop.shape[1]] = crop
    return sq, max(crop.shape[:2])

def cutout_colored(path, fr, iters=8, sat_min=60):
    """For brightly wrapped items (bouillon cubes): GrabCut, then drop grey, low-colour pixels (shadow and
    table) and keep the largest coloured shape with its holes filled."""
    img = cv2.imread(path); H, W = img.shape[:2]
    k = 900 / max(H, W); sm = cv2.resize(img, (int(W*k), int(H*k)), interpolation=cv2.INTER_AREA); h, w = sm.shape[:2]
    x0, y0, x1, y1 = fr; rect = (int(x0*w), int(y0*h), int((x1-x0)*w), int((y1-y0)*h))
    mask = np.zeros((h, w), np.uint8); bgd = np.zeros((1,65)); fgd = np.zeros((1,65))
    cv2.grabCut(sm, mask, rect, bgd, fgd, iters, cv2.GC_INIT_WITH_RECT)
    m = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
    hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
    colored = (hsv[..., 1] >= sat_min).astype(np.uint8) * 255
    m = cv2.bitwise_and(m, colored)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3,3),np.uint8))
    n, lbl, st, _ = cv2.connectedComponentsWithStats(m)
    if n > 1: m = np.where(lbl == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15,15),np.uint8))
    ff = m.copy(); cv2.floodFill(ff, np.zeros((h+2, w+2), np.uint8), (0,0), 255); m = m | cv2.bitwise_not(ff)
    # straighten the outline: use the convex hull (cubes and boxes are convex)
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    hull = cv2.convexHull(max(cnts, key=cv2.contourArea)); m = np.zeros_like(m); cv2.fillPoly(m, [hull], 255)
    m = cv2.erode(m, np.ones((3,3),np.uint8))
    m = cv2.GaussianBlur(cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR), (5,5), 0)
    a = m.astype(np.float32)[..., None] / 255
    out = (img.astype(np.float32) * a + 255 * (1 - a)).astype(np.uint8)
    ys, xs = np.where(m > 128); X0, X1, Y0, Y1 = xs.min(), xs.max(), ys.min(), ys.max()
    crop = out[Y0:Y1+1, X0:X1+1]
    side = int(max(crop.shape[:2]) / 0.86); sq = np.full((side, side, 3), 255, np.uint8)
    oy, ox = (side - crop.shape[0]) // 2, (side - crop.shape[1]) // 2
    sq[oy:oy+crop.shape[0], ox:ox+crop.shape[1]] = crop
    return sq, max(crop.shape[:2])
