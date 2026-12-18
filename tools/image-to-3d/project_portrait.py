"""Project the conditioning portrait onto the visible front of a TRELLIS bust.

Alignment: fit a camera (scale, offset, optional perspective) so the mesh's front
silhouette matches the portrait's foreground mask (IoU), then give each visible,
front-facing vertex the portrait colour, blended into the Gaussian colours at the
edges.  in.npz -> out.npz (+ debug overlay png).
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.optimize import minimize

src, dst = sys.argv[1], sys.argv[2]
d = dict(np.load(src))
v, f, gc = d['vertices'].astype(np.float64), d['faces'], d['colors'].astype(np.float32)
img = d['preprocessed'].astype(np.float32) / 255.0
H, W = img.shape[:2]
mask = img.max(-1) > 0.03
mask = ndimage.binary_opening(ndimage.binary_fill_holes(mask), iterations=2)

# vertex normals
fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
vn = np.zeros_like(v)
for k in range(3):
    np.add.at(vn, f[:, k], fn)
vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12

G = 259  # silhouette grid (half resolution)


def rotz(pts, yaw):
    c, sn = np.cos(yaw), np.sin(yaw)
    x = pts[:, 0] * MIRROR[0]
    return np.stack([c * x - sn * pts[:, 1], sn * x + c * pts[:, 1], pts[:, 2]], 1)


MIRROR = [1.0]


YAW = [0.0]


def project(p, pts=None):
    s, tx, ty, dist = p
    pts = rotz(v, YAW[0]) if pts is None else pts
    persp = dist / (dist + pts[:, 1]) if dist > 0 else 1.0   # camera on -Y looking +Y
    u = W / 2 + tx + s * pts[:, 0] * persp
    w = H / 2 + ty - s * pts[:, 2] * persp
    return u, w


def silhouette(p):
    u, w = project(p)
    gu = np.clip((u * G / W).astype(int), 0, G - 1)
    gw = np.clip((w * G / H).astype(int), 0, G - 1)
    m = np.zeros((G, G), bool)
    m[gw, gu] = True
    return ndimage.binary_closing(m, iterations=2)


small_mask = np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).resize((G, G), Image.NEAREST)) > 127


def neg_iou(p):
    m = silhouette(p)
    return -(m & small_mask).sum() / max(1, (m | small_mask).sum())


# coarse search then refine
ys, xs = np.nonzero(mask)
best = None
coarse = []
for mir, yaw in [(m, y) for m in (1.0,) for y in np.radians(np.arange(-45, 46, 9))]:
    YAW[0] = yaw; MIRROR[0] = mir
    for s in np.linspace(0.6, 1.3, 8) * (xs.max() - xs.min()):
        for ty in np.linspace(-0.15, 0.15, 4) * H:
            p = [s, (xs.min() + xs.max()) / 2 - W / 2, ty, 0.0]
            coarse.append((neg_iou(p), yaw, mir))
_, yaw0, MIRROR[0] = min(coarse)
print('coarse', round(-min(coarse)[0], 3), 'yaw', round(float(np.degrees(yaw0))), 'mirror', MIRROR[0])
for yaw in yaw0 + np.radians(np.arange(-6, 7, 3)):
  YAW[0] = yaw
  for dist in (0.0, 2.5):
    for s in np.linspace(0.6, 1.3, 15) * (xs.max() - xs.min()):
        for ty in np.linspace(-0.15, 0.15, 7) * H:
            p = [s, (xs.min() + xs.max()) / 2 - W / 2, ty, dist]
            val = neg_iou(p)
            if best is None or val < best[0]:
                best = (val, p, yaw)
YAW[0] = best[2]
r = minimize(lambda q: neg_iou([q[0], q[1], q[2], best[1][3]]), best[1][:3], method='Nelder-Mead',
             options={'xatol': 0.3, 'fatol': 1e-5, 'maxiter': 400, 'initial_simplex': None})
p = [*r.x, best[1][3]]
print('yaw', round(float(np.degrees(YAW[0])), 1), 'fit', np.round(p, 2), 'IoU', round(-neg_iou(p), 4))
import os

# --- colour refinement on the head: align photo features to the Gaussian colour features
lum_img = ndimage.gaussian_filter(img @ np.array([0.3, 0.59, 0.11]), 2.0)
lum_gc = gc @ np.array([0.3, 0.59, 0.11])
zr = v[:, 2]
head = zr > zr.min() + 0.62 * (zr.max() - zr.min())


def vis_for(yaw, pp):
    vr_ = rotz(v, yaw); vn_ = rotz(vn, yaw)
    uu, ww = project(pp, vr_)
    zu_ = np.clip(np.round(uu).astype(int), 0, W - 1); zw_ = np.clip(np.round(ww).astype(int), 0, H - 1)
    zb = np.full((H, W), np.inf); np.minimum.at(zb, (zw_, zu_), vr_[:, 1])
    zb = ndimage.grey_erosion(zb, size=3)
    return (vr_[:, 1] <= zb[zw_, zu_] + 0.015) & (-vn_[:, 1] > 0.35)


def ncc(a, b):
    a = a - a.mean(); b = b - b.mean()
    return float((a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-9))


best_c = None
base = list(p); yaw_s = YAW[0]
for yaw in yaw_s + np.radians(np.arange(-12, 13, 3)):
    YAW[0] = yaw
    sel_v = vis_for(yaw, base) & head
    if sel_v.sum() < 200:
        continue
    pts = rotz(v[sel_v], yaw); target = lum_gc[sel_v]
    for sc in base[0] * np.array([0.94, 0.97, 1.0, 1.03, 1.06]):
        for dx in np.arange(-15, 16, 3):
            for dy in np.arange(-15, 16, 3):
                pp = [sc, base[1] + dx, base[2] + dy, base[3]]
                uu, ww = project(pp, pts)
                ui = np.clip(np.round(uu).astype(int), 0, W - 1); wi = np.clip(np.round(ww).astype(int), 0, H - 1)
                c = ncc(lum_img[wi, ui], target)
                if best_c is None or c > best_c[0]:
                    best_c = (c, pp, yaw)
c0 = None
YAW[0] = yaw_s
if best_c:
    YAW[0] = best_c[2]; p = best_c[1]
    print('colour refine ncc', round(best_c[0], 3), 'yaw', round(float(np.degrees(YAW[0])), 1), 'p', np.round(p, 1))

if os.environ.get('SCORE_ONLY'):
    print('SCORE', src, 'yaw', round(float(np.degrees(YAW[0])), 1), 'ncc', round(best_c[0] if best_c else 0, 3), 'iou', round(-neg_iou(p), 3)); sys.exit(0)
# visibility via a fine z-buffer (nearest to camera = smallest y)
vr = rotz(v, YAW[0]); vnr = rotz(vn, YAW[0])
u, w = project(p, vr)
zu = np.clip(np.round(u).astype(int), 0, W - 1)
zw = np.clip(np.round(w).astype(int), 0, H - 1)
zbuf = np.full((H, W), np.inf)
np.minimum.at(zbuf, (zw, zu), vr[:, 1])
zbuf = ndimage.grey_erosion(zbuf, size=3)  # fill pinholes: min over a 3x3 window
visible = vr[:, 1] <= zbuf[zw, zu] + 0.015

# bilinear sample of the portrait
def bilinear(im, x, y):
    x = np.clip(x, 0, W - 1.001); y = np.clip(y, 0, H - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    ax, ay = (x - x0)[:, None], (y - y0)[:, None]
    return (im[y0, x0] * (1 - ax) * (1 - ay) + im[y0, x0 + 1] * ax * (1 - ay)
            + im[y0 + 1, x0] * (1 - ax) * ay + im[y0 + 1, x0 + 1] * ax * ay)

proj = bilinear(img, u, w)
inner = ndimage.binary_erosion(mask, iterations=3)
facing = np.clip((-vnr[:, 1] - 0.40) / 0.30, 0, 1)
wgt = facing * visible * inner[zw, zu]
# feather the projected region so its boundary does not show a seam
wgt = np.clip(wgt, 0, 1) ** 0.6
# match overall brightness of the Gaussian colours to the photo where both exist
sel = wgt > 0.8
if sel.sum() > 100:
    gain = np.clip(proj[sel].mean(0) / (gc[sel].mean(0) + 1e-4), 0.7, 2.0)
    gc_adj = np.clip(gc * gain, 0, 1)
else:
    gc_adj = gc
d['colors'] = (proj * wgt[:, None] + gc_adj * (1 - wgt[:, None])).astype(np.float32)
d['projection'] = np.array([*p, YAW[0]], np.float64)
np.savez_compressed(dst, **d)
print('projected', round(float(sel.mean()), 3), 'gain', np.round(gain if sel.sum() > 100 else [1, 1, 1], 2))

# debug overlay: mesh silhouette edge over portrait
sil = silhouette(p)
edge = sil ^ ndimage.binary_erosion(sil)
ov = (img * 255).astype(np.uint8).copy()
big = np.asarray(Image.fromarray(edge.astype(np.uint8) * 255).resize((W, H), Image.NEAREST)) > 127
ov[big] = [255, 40, 40]
Image.fromarray(ov).save(dst.replace('.npz', '-align.png'))
