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
import cv2
vr = rotz(v, YAW[0]); vnr = rotz(vn, YAW[0])
u, w = project(p, vr)
zu = np.clip(np.round(u).astype(int), 0, W - 1)
zw = np.clip(np.round(w).astype(int), 0, H - 1)
zbuf = np.full((H, W), np.inf)
np.minimum.at(zbuf, (zw, zu), vr[:, 1])
zbuf = ndimage.grey_erosion(zbuf, size=3)  # fill pinholes: min over a 3x3 window
visible = vr[:, 1] <= zbuf[zw, zu] + np.where(head, 0.07, 0.015)  # nose-shadowed cheeks still take the photo

# --- dense head warp: move photo features onto the mesh's own features.
# Render the mesh with its Gaussian colours from the fitted camera, then optical flow
# render -> photo, kept to the head and smoothed hard.
vis2 = vr[:, 1] <= zbuf[zw, zu] + 0.012
R = np.zeros((H, W, 3), np.float32); Cn = np.zeros((H, W), np.float32)
np.add.at(R, (zw[vis2], zu[vis2]), gc[vis2]); np.add.at(Cn, (zw[vis2], zu[vis2]), 1)
Mr = Cn > 0; R[Mr] /= Cn[Mr, None]
for _ in range(2):
    Rb = ndimage.uniform_filter(R * Mr[..., None], (3, 3, 1)); Mb = ndimage.uniform_filter(Mr.astype(np.float32), 3)
    fill = (~Mr) & (Mb > 0.3); R[fill] = Rb[fill] / Mb[fill, None]; Mr |= fill
def _prep(x):
    g = cv2.cvtColor((np.clip(x, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    return cv2.createCLAHE(2.0, (8, 8)).apply(g)
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(_prep(R), _prep(img), None)
headv = vis2 & head
hm = np.zeros((H, W), bool); hm[zw[headv], zu[headv]] = True
hm = ndimage.binary_closing(hm, iterations=4)
hw = cv2.GaussianBlur(ndimage.binary_erosion(hm, iterations=6).astype(np.float32), (0, 0), 10)
flow = cv2.GaussianBlur(flow * hw[..., None], (0, 0), 5)
flow *= np.clip(30.0 / (np.linalg.norm(flow, axis=2, keepdims=True) + 1e-6), 0, 1)  # cap at 30 px
print('flow mean', round(float(np.linalg.norm(flow, axis=2)[hm].mean()), 2))
uf = u + flow[zw, zu, 0]; wf = w + flow[zw, zu, 1]

# bilinear sample of the portrait
def bilinear(im, x, y):
    x = np.clip(x, 0, W - 1.001); y = np.clip(y, 0, H - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    ax, ay = (x - x0)[:, None], (y - y0)[:, None]
    return (im[y0, x0] * (1 - ax) * (1 - ay) + im[y0, x0 + 1] * ax * (1 - ay)
            + im[y0 + 1, x0] * (1 - ax) * ay + im[y0 + 1, x0 + 1] * ax * ay)

proj = bilinear(img, uf, wf)
inner = ndimage.binary_erosion(mask, iterations=3)
# Skin guard: the mesh's face is often wider than the photo's, so its cheek edges sample hair
# or background. Where the Gaussian colour says skin and the photo sample does not, use the
# nearest photo skin instead.
from scipy.spatial import cKDTree
fr0 = head & visible & (-vnr[:, 1] > 0.5)
if fr0.sum() > 500:
    xs_ = vr[fr0, 0]; cmid = np.abs(xs_ - np.median(xs_)) < 0.25 * np.ptp(xs_)
    ref = np.median(proj[fr0][cmid], 0)
    def skin(cc, sig=0.16):
        return np.exp(-(((cc - ref) ** 2).sum(1)) / sig ** 2)
    sg, sp = skin(np.clip(gc * np.clip(ref / (np.median(gc[fr0][cmid], 0) + 1e-4), 0.7, 2.0), 0, 1)), skin(proj)
    bad = head & (sg > 0.5) & (sp < 0.2)
    good = np.nonzero(head & (sp > 0.6) & visible)[0]
    if bad.sum() and len(good) > 50:
        dk_, ik_ = cKDTree(v[good]).query(v[bad], k=6)
        wk_ = 1.0 / (dk_ + 1e-3); wk_ /= wk_.sum(1, keepdims=True)
        proj[bad] = (proj[good][ik_] * wk_[..., None]).sum(1)
    print('skin guard replaced', int(bad.sum()), 'ref', np.round(ref, 2))
facing = np.clip((-vnr[:, 1] - 0.22) / 0.30, 0, 1)
wgt = facing * visible * inner[np.clip(np.round(wf).astype(int), 0, H - 1), np.clip(np.round(uf).astype(int), 0, W - 1)]
wgt = np.clip(wgt, 0, 1) ** 0.6
# match overall brightness of the Gaussian colours to the photo where both exist
sel = wgt > 0.8
gain = np.ones(3)
# Colour transfer Gaussian -> photo: affine fit where both exist, applied to the rest, so
# off-camera surfaces keep their own (skin / hair / cloth) colours in the photo's tones.
if sel.sum() > 100:
    A = np.concatenate([gc[sel], np.ones((sel.sum(), 1))], 1)
    Mx, *_ = np.linalg.lstsq(A, proj[sel], rcond=None)
    Mx[:3] = 0.5 * Mx[:3] + 0.5 * np.eye(3) * np.clip(np.diag(Mx[:3]).mean(), 0.6, 1.6)  # damp cross-channel terms
    Mx[:3] = np.clip(Mx[:3], -0.3, 1.8)
    gc_adj = np.clip(np.concatenate([gc, np.ones((len(gc), 1))], 1) @ Mx, 0, 1)
    gain = np.diag(Mx[:3])
else:
    gc_adj = gc.copy()
d['colors'] = (proj * wgt[:, None] + gc_adj * (1 - wgt[:, None])).astype(np.float32)
d['gauss_adj'] = gc_adj.astype(np.float32)
d['photo_w'] = wgt.astype(np.float32)
d['photo_px'] = np.stack([uf, wf], 1).astype(np.float32)   # in the 518 preprocessed frame
d['projection'] = np.array([*p, YAW[0]], np.float64)
np.savez_compressed(dst, **d)
print('projected', round(float(sel.mean()), 3), 'gain', np.round(gain, 2))

# debug overlay: mesh silhouette edge over portrait
sil = silhouette(p)
edge = sil ^ ndimage.binary_erosion(sil)
ov = (img * 255).astype(np.uint8).copy()
big = np.asarray(Image.fromarray(edge.astype(np.uint8) * 255).resize((W, H), Image.NEAREST)) > 127
ov[big] = [255, 40, 40]
Image.fromarray(ov).save(dst.replace('.npz', '-align.png'))
