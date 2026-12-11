import cv2, numpy as np
def enhance(path, out):
    im = cv2.imread(path)
    bg = np.all(im > 250, axis=2)                      # white canvas stays pure white
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB); L, A, B = cv2.split(lab)
    L = cv2.createCLAHE(clipLimit=1.6, tileGridSize=(8, 8)).apply(L)   # local light, opens up dark areas
    lut = np.array([min(255, 255 * ((i / 255) ** 0.85) * 1.04) for i in range(256)], np.uint8)  # brighter mid-tones
    L = cv2.LUT(L, lut)
    im2 = cv2.cvtColor(cv2.merge([L, A, B]), cv2.COLOR_LAB2BGR)
    hsv = cv2.cvtColor(im2, cv2.COLOR_BGR2HSV).astype(np.float32); hsv[..., 1] = np.clip(hsv[..., 1] * 1.08, 0, 255)
    im2 = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
    blur = cv2.GaussianBlur(im2, (0, 0), 2); im2 = cv2.addWeighted(im2, 1.35, blur, -0.35, 0)   # light sharpen
    im2[bg] = 255
    cv2.imwrite(out, im2)
for k in ("moss-doli", "begue-gingembre", "menthe-fraiche-v2"):
    enhance(f"out/{k}.png", f"out/{k}-enh.png")
a=[cv2.resize(cv2.imread(f"out/{k}.png"),(400,400)) for k in ("moss-doli","begue-gingembre","menthe-fraiche-v2")]
b=[cv2.resize(cv2.imread(f"out/{k}-enh.png"),(400,400)) for k in ("moss-doli","begue-gingembre","menthe-fraiche-v2")]
cv2.imwrite("cmp.jpg", np.vstack([np.hstack(a), np.hstack(b)]))
