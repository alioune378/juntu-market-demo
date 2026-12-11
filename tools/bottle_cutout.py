"""Cut Jamila's flavoring-bottle photos onto white: GrabCut in a hand-measured box, then a bottle-shaped
silhouette (cap rows mirrored, straight body sides, rounded shoulders and base). Nothing on the pack is edited."""
import cv2, numpy as np, sys
from scipy.ndimage import median_filter
sys.path.insert(0, __import__("os").path.dirname(__file__))
from bottle_cutout_boxes import R, B
def cut(k):
    img = cv2.imread(f"/tmp/ess/in/essence-{k}.jpg"); H, W = img.shape[:2]
    x0, y0, x1, y1 = R[k]; s = 0.5
    sm = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    rect = (int(x0*s), int(y0*s), int((x1-x0)*s), int((y1-y0)*s))
    mask = np.zeros(sm.shape[:2], np.uint8); b = np.zeros((1,65)); f = np.zeros((1,65))
    cv2.grabCut(sm, mask, rect, b, f, 10, cv2.GC_INIT_WITH_RECT)
    m = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5,5),np.uint8))
    n, lbl, st, _ = cv2.connectedComponentsWithStats(m)
    m = np.where(lbl == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
    ys = np.where(m.any(1))[0]; Y0, Y1 = ys.min(), ys.max(); N = m.shape[0]
    L = np.full(N, -1.0); Rr = np.full(N, -1.0)
    for y in range(Y0, Y1+1):
        xs = np.where(m[y])[0]
        if len(xs): L[y], Rr[y] = xs.min(), xs.max()
    at = lambda a: Y0 + a*(Y1-Y0)
    body = [y for y in range(int(at(.42)), int(at(.85))) if L[y] >= 0]
    Lm = np.percentile([L[y] for y in body], 60); Rm = np.percentile([Rr[y] for y in body], 40)
    cx, Wb = (Lm+Rm)/2, (Rm-Lm)/2*0.985
    yc = at(.35)
    hw = np.array([max(cx-L[y], Rr[y]-cx) if (L[y] >= 0 and y < yc) else 0 for y in range(N)])
    hw = np.minimum(median_filter(hw, size=7), Wb)
    for y in range(int(yc), N):
        if L[y] >= 0:
            if y < at(.85): L[y], Rr[y] = cx-Wb, cx+Wb
            else: L[y], Rr[y] = max(L[y], cx-Wb), min(Rr[y], cx+Wb)
    Yb = min((B[k][3]-12)*s, max(y for y in range(N) if L[y] >= 0)); e = .2*Wb
    for y in range(N):
        if y > Yb: L[y] = -1; hw[y] = 0
        elif y > Yb-e and L[y] >= 0:
            t = (y-(Yb-e))/e; w = Wb*np.sqrt(max(0, 1-t*t))
            L[y], Rr[y] = max(L[y], cx-w), min(Rr[y], cx+w)
    wid = lambda y: hw[y] if hw[y] > 0 else ((Rr[y]-L[y])/2 if L[y] >= 0 else 0)
    ys_ = next(y for y in range(Y0, N) if wid(y) >= .95*Wb)
    rx, ry = .3*Wb, .2*Wb
    for y in range(ys_, int(ys_+ry)+1):
        t = (ys_+ry-y)/ry; w = Wb - rx + rx*np.sqrt(max(0, 1-t*t))
        if hw[y] > 0: hw[y] = min(hw[y], w)
        elif L[y] >= 0: L[y], Rr[y] = max(L[y], cx-w), min(Rr[y], cx+w)
    hm = np.zeros_like(m)
    for y in range(Y0, N):
        if hw[y] > 2: hm[y, int(round(cx-hw[y])):int(round(cx+hw[y]))+1] = 255
        elif L[y] >= 0: hm[y, int(L[y]):int(Rr[y])+1] = 255
    hm = np.where(cv2.GaussianBlur(hm, (9, 15), 0) > 127, 255, 0).astype(np.uint8)
    m = cv2.resize(hm, (W, H), interpolation=cv2.INTER_LINEAR)
    m = cv2.erode(m, np.ones((3,3),np.uint8))
    m = cv2.GaussianBlur(m, (7,7), 0)
    a = m.astype(np.float32)[..., None] / 255
    out = (img.astype(np.float32) * a + 255 * (1 - a)).astype(np.uint8)
    ys, xs = np.where(m > 128); X0, X1, YY0, YY1 = xs.min(), xs.max(), ys.min(), ys.max()
    crop = out[YY0:YY1+1, X0:X1+1]
    side = int(max(crop.shape[:2]) / 0.86); sq = np.full((side, side, 3), 255, np.uint8)
    oy, ox = (side - crop.shape[0]) // 2, (side - crop.shape[1]) // 2
    sq[oy:oy+crop.shape[0], ox:ox+crop.shape[1]] = crop
    cv2.imwrite(f"/tmp/ess/out/essence-{k}.png", sq)
    return max(crop.shape[:2])
if __name__ == "__main__":
    for k in (sys.argv[1:] or R): print(k, cut(k))
