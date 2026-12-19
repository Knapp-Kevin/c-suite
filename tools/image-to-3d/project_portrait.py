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

# --- keep only what an outside viewer can see. The generator's mesh is a hollow shell with an
# inner wall (about half its faces); left in, the inner wall eats half the triangle budget and
# pokes through the surface after decimation.
def prune_hidden(v, f, gc):
    seen = np.zeros(len(v), bool)
    ctr = (v.min(0) + v.max(0)) / 2; ext = np.ptp(v, axis=0).max() * 0.75; G_ = 640
    for el in np.radians([-25, 0, 25, 55, 85]):
        for az in np.radians(np.arange(0, 360, 30)):
            fw_ = np.array([np.cos(el) * np.sin(az), -np.cos(el) * np.cos(az), np.sin(el)])   # towards the viewer
            rt = np.array([np.cos(az), np.sin(az), 0.0]); up = np.cross(fw_, rt)
            q = v - ctr
            gx = np.clip(((q @ rt) / ext * 0.5 + 0.5) * G_, 0, G_ - 1).astype(int)
            gy = np.clip(((q @ up) / ext * 0.5 + 0.5) * G_, 0, G_ - 1).astype(int)
            dep = -(q @ fw_)
            zb = np.full((G_, G_), np.inf); np.minimum.at(zb, (gy, gx), dep)
            zb = ndimage.grey_erosion(zb, size=3)
            seen |= dep <= zb[gy, gx] + 0.012
    E_ = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    for _ in range(2):   # two rings of margin
        nb = np.zeros(len(v), bool); nb[E_[seen[E_[:, 0]], 1]] = True; nb[E_[seen[E_[:, 1]], 0]] = True; seen |= nb
    idx = np.full(len(v), -1); idx[seen] = np.arange(seen.sum())
    f2 = f[seen[f].all(1)]
    print('pruned hidden: kept', int(seen.sum()), 'of', len(v), 'vertices')
    return v[seen], idx[f2], gc[seen]


v, f, gc = prune_hidden(v, f, gc)
d['vertices'], d['faces'], d['colors'] = v.astype(np.float32), f, gc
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
import cv2
from scipy.spatial import cKDTree
LUM = np.array([0.3, 0.59, 0.11])


def normals_of(vv):
    fn_ = np.cross(vv[f[:, 1]] - vv[f[:, 0]], vv[f[:, 2]] - vv[f[:, 0]])
    vn_ = np.zeros_like(vv)
    for k_ in range(3):
        np.add.at(vn_, f[:, k_], fn_)
    return vn_ / (np.linalg.norm(vn_, axis=1, keepdims=True) + 1e-12)


def _prep(x):
    g = cv2.cvtColor((np.clip(x, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    return cv2.createCLAHE(2.0, (8, 8)).apply(g)


def view(vr_, sigma):
    """Z-buffer, Gaussian-colour render and head-only optical flow (render -> photo) for a mesh
    already in the camera frame."""
    u_, w_ = project(p, vr_)
    zu_ = np.clip(np.round(u_).astype(int), 0, W - 1); zw_ = np.clip(np.round(w_).astype(int), 0, H - 1)
    zb = np.full((H, W), np.inf); np.minimum.at(zb, (zw_, zu_), vr_[:, 1])
    zb = ndimage.grey_erosion(zb, size=3)  # fill pinholes: min over a 3x3 window
    vis2 = vr_[:, 1] <= zb[zw_, zu_] + 0.012
    R = np.zeros((H, W, 3), np.float32); Cn = np.zeros((H, W), np.float32)
    np.add.at(R, (zw_[vis2], zu_[vis2]), gc[vis2]); np.add.at(Cn, (zw_[vis2], zu_[vis2]), 1)
    Mr = Cn > 0; R[Mr] /= Cn[Mr, None]
    for _ in range(2):
        Rb = ndimage.uniform_filter(R * Mr[..., None], (3, 3, 1)); Mb = ndimage.uniform_filter(Mr.astype(np.float32), 3)
        fill = (~Mr) & (Mb > 0.3); R[fill] = Rb[fill] / Mb[fill, None]; Mr |= fill
    fl = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(_prep(R), _prep(img), None)
    headv = vis2 & (body if os.environ.get('WARP_BODY') else head)
    hm_ = np.zeros((H, W), bool); hm_[zw_[headv], zu_[headv]] = True
    hm_ = ndimage.binary_closing(hm_, iterations=4)
    hw_ = cv2.GaussianBlur(ndimage.binary_erosion(hm_, iterations=6).astype(np.float32), (0, 0), 10)
    fl = cv2.GaussianBlur(fl * hw_[..., None], (0, 0), sigma)
    fl *= np.clip(30.0 / (np.linalg.norm(fl, axis=2, keepdims=True) + 1e-6), 0, 1)  # cap at 30 px
    return u_, w_, zu_, zw_, zb, fl, hm_


zr_ = v[:, 2]; body = zr_ > zr_.min() + 0.10 * (zr_.max() - zr_.min())
# --- geometry warp: move the head's features to where the portrait has them.
# The flow field is smooth and applied by screen position to every vertex behind that pixel,
# so the head deforms as one volume; from the portrait camera the bust then matches the photo.
vr = rotz(v, YAW[0])
s_ = p[0]
for it in range(int(os.environ.get('WARP_ITERS', '3'))):
    u, w, zu, zw, zbuf, flow, hm = view(vr, 9)
    persp = p[3] / (p[3] + vr[:, 1]) if p[3] > 0 else 1.0
    fu = ndimage.map_coordinates(flow[..., 0], [w, u], order=1, mode='nearest')
    fw = ndimage.map_coordinates(flow[..., 1], [w, u], order=1, mode='nearest')
    vr[:, 0] += fu / (s_ * persp); vr[:, 2] -= fw / (s_ * persp)
    print('warp', it, 'flow mean', round(float(np.linalg.norm(flow, axis=2)[hm].mean()), 2))
c_, sn_ = np.cos(-YAW[0]), np.sin(-YAW[0])
v = np.stack([c_ * vr[:, 0] - sn_ * vr[:, 1], sn_ * vr[:, 0] + c_ * vr[:, 1], vr[:, 2]], 1)
vn = normals_of(v); vnr = rotz(vn, YAW[0])
d['vertices'] = v.astype(np.float32)

# --- residual texture warp on the warped mesh
u, w, zu, zw, zbuf, flow, hm = view(vr, 5)
print('flow mean', round(float(np.linalg.norm(flow, axis=2)[hm].mean()), 2))
visible = vr[:, 1] <= zbuf[zw, zu] + np.where(head, 0.02, 0.015)
uf = u + flow[zw, zu, 0]; wf = w + flow[zw, zu, 1]


def bilinear(im, x, y):
    x = np.clip(x, 0, W - 1.001); y = np.clip(y, 0, H - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    ax, ay = (x - x0)[:, None], (y - y0)[:, None]
    return (im[y0, x0] * (1 - ax) * (1 - ay) + im[y0, x0 + 1] * ax * (1 - ay)
            + im[y0 + 1, x0] * (1 - ax) * ay + im[y0 + 1, x0 + 1] * ax * ay)


proj = bilinear(img, uf, wf)
inner = ndimage.binary_erosion(mask, iterations=3)
# Skin guard: where the Gaussian colour says skin and the photo sample does not (hair or
# background at a cheek edge), use the nearest photo skin instead.
fr0 = head & visible & (-vnr[:, 1] > 0.5)
xs_ = vr[fr0, 0]; cmid = np.abs(xs_ - np.median(xs_)) < 0.25 * np.ptp(xs_)
ref = np.median(proj[fr0][cmid], 0)


def skin(cc, sig=0.16):
    return np.exp(-(((cc - ref) ** 2).sum(1)) / sig ** 2)


gcn = np.clip(gc * np.clip(ref / (np.median(gc[fr0][cmid], 0) + 1e-4), 0.7, 2.0), 0, 1)
sg, sp = skin(gcn), skin(proj)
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
if os.environ.get('DEBUG'):   # front surface as the camera sees it: R = not visible, G = photo weight, B = facing
    fl_ = vr[:, 1] <= zbuf[zw, zu] + 0.012
    dbg = np.zeros((H, W, 3), np.float32)
    for ch, val in ((2, 1.0 - visible), (1, wgt), (0, facing)):
        np.maximum.at(dbg[..., ch], (zw[fl_], zu[fl_]), val[fl_].astype(np.float32))
    cv2.imwrite(dst.replace('.npz', '-wgt.png'), cv2.resize((np.concatenate([img[..., ::-1], cv2.dilate(dbg, np.ones((2, 2)))], 1) * 255).astype(np.uint8), None, fx=2, fy=2))

# Colour transfer Gaussian -> photo: affine fit where both exist, applied to the rest, so
# off-camera surfaces keep their own (skin / hair / cloth) colours in the photo's tones.
sel = wgt > 0.8
gain = np.ones(3); off = np.zeros(3)
for ch in range(3):   # per channel gain + offset: no cross-channel terms, so no tints
    g_, o_ = np.polyfit(gc[sel, ch], proj[sel, ch], 1)
    gain[ch] = np.clip(g_, 0.6, 1.6); off[ch] = np.median(proj[sel, ch] - gain[ch] * gc[sel, ch])
gain = 0.5 * gain + 0.5 * gain.mean(); off = 0.5 * off + 0.5 * off.mean()
gc_adj = np.clip(gc * gain + off, 0, 1)

import scipy.sparse as sp_
E = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
Adj = sp_.coo_matrix((np.ones(len(E) * 2, np.float32), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(len(v),) * 2).tocsr()
deg = np.asarray(Adj.sum(1)).ravel() + 1e-6
# "face core": surface whose photographed surroundings are skin (covers skin the camera could
# not see: behind spectacle lenses, beside the nose, the far cheek)
m_ = (head & (wgt > 0.5)).astype(np.float32); num = m_ * sp.astype(np.float32); den = m_.copy()
for _ in range(60):
    num = 0.5 * num + 0.5 * (Adj @ num) / deg; den = 0.5 * den + 0.5 * (Adj @ den) / deg
core = np.where(head, np.clip((num / np.maximum(den, 1e-6) - 0.55) / 0.2, 0, 1) * (den > 1e-4), 0).astype(np.float32)
# --- mirror fill: the side of the face the camera cannot see takes the photo of the side it can.
# Sagittal plane of the head (in the camera frame): normal (cos a, sin a, 0), offset t.
skin_v = np.nonzero(head & (sg > 0.45))[0]
rng = np.random.default_rng(0)
tree_s = cKDTree(vr[skin_v[rng.permutation(len(skin_v))[:40000]]])
samp = vr[skin_v[rng.permutation(len(skin_v))[:5000]]]
x0 = np.median(vr[skin_v, 0])
# cost: mirrored skin lands on skin (geometry) and mirrored photo features land on the same
# features (texture: local-contrast grey of the photo where both sides were photographed)
feat = _prep(img).astype(np.float32) / 255.0
dv = np.nonzero(head & (wgt > 0.75))[0]
fv = feat[np.clip(np.round(wf[dv]).astype(int), 0, H - 1), np.clip(np.round(uf[dv]).astype(int), 0, W - 1)]
tree_d = cKDTree(vr[dv]); sd = rng.permutation(len(dv))[:6000]


def sym_cost(q):   # yaw, roll, offset
    n_ = np.array([np.cos(q[0]) * np.cos(q[1]), np.sin(q[0]) * np.cos(q[1]), np.sin(q[1])])
    m_ = samp - 2 * ((samp @ n_) - q[2])[:, None] * n_
    geo = np.minimum(tree_s.query(m_)[0], 0.05).mean()
    m2 = vr[dv[sd]] - 2 * ((vr[dv[sd]] @ n_) - q[2])[:, None] * n_
    d2, i2 = tree_d.query(m2)
    okp = d2 < 0.025
    tex = np.abs(fv[sd][okp] - fv[i2[okp]]).mean() if okp.sum() > 600 else 0.5
    return geo / 0.015 + tex / 0.12 + 4.0 * max(0.0, abs(q[0] - YAW[0]) - np.radians(25)) + 4.0 * max(0.0, abs(q[1]) - np.radians(15))


best_m = None
# prior: the head faces roughly where the bust does, so the plane's yaw is near the camera's
for a in YAW[0] + np.radians(np.arange(-25, 25.1, 2.5)):
    t0 = np.median(vr[skin_v] @ np.array([np.cos(a), np.sin(a), 0.0]))
    for t in t0 + np.arange(-0.06, 0.061, 0.01):
        cost = sym_cost([a, 0.0, t])
        if best_m is None or cost < best_m[0]:
            best_m = (cost, a, t)
rs = minimize(sym_cost, [best_m[1], 0.0, best_m[2]], method='Nelder-Mead',
              options={'xatol': 1e-3, 'fatol': 1e-5, 'maxiter': 200, 'initial_simplex': [[best_m[1], 0, best_m[2]], [best_m[1] + 0.04, 0, best_m[2]], [best_m[1], 0.05, best_m[2]], [best_m[1], 0, best_m[2] + 0.01]]})
a_m, b_m, t_m = rs.x
nrm = np.array([np.cos(a_m) * np.cos(b_m), np.sin(a_m) * np.cos(b_m), np.sin(b_m)])
print('symmetry plane yaw', round(float(np.degrees(a_m)), 1), 'roll', round(float(np.degrees(b_m)), 1), 'cost', round(float(best_m[0]), 3), '->', round(float(rs.fun), 3))
src_i = np.nonzero(head & (wgt > 0.75))[0]
mir = vr - 2 * ((vr @ nrm) - t_m)[:, None] * nrm
dk, ik = cKDTree(vr[src_i]).query(mir[head], k=4)
wk = 1.0 / (dk + 2e-3); wk /= wk.sum(1, keepdims=True)
hidx = np.nonzero(head)[0]
mpx = np.zeros((len(v), 2), np.float32); mw = np.zeros(len(v), np.float32)
mpx[hidx, 0] = (uf[src_i][ik] * wk).sum(1); mpx[hidx, 1] = (wf[src_i][ik] * wk).sum(1)
mcol = (gc_adj[src_i][ik] * wk[..., None]).sum(1)
near = np.clip(2.0 - dk[:, 0] / 0.025, 0, 1)                       # mirrored point lies on a photographed surface
alike = np.exp(-((gc_adj[hidx] - mcol) ** 2).sum(1) / 0.22 ** 2)   # and both sides are the same material
msk = (sp[src_i][ik] * wk).sum(1)   # the mirrored photo sample is skin
mw[hidx] = near * np.maximum(alike, core[hidx] * (msk > 0.5))
# feather the weights over the mesh so the transitions are soft
for k_ in range(6):
    sm_ = 0.5 * mw + 0.5 * (Adj @ mw) / deg
    mw = np.minimum(mw, sm_) if k_ < 2 else sm_
mw = np.clip(mw, 0, 1) * (1 - wgt)
print('mirror filled', int((mw > 0.5).sum()), 'of head', int(head.sum()))
# the mirrored side gives tone and broad shading only (blurred photo): no doubled features if the plane is a little off
mproj = bilinear(cv2.GaussianBlur(img, (0, 0), 3.5), mpx[:, 0].astype(np.float64), mpx[:, 1].astype(np.float64))

# --- even out the portrait's one-sided lighting: where the mirrored side of the face is
# brighter at low frequency, lift this side towards it (never darken).
both = (wgt[hidx] > 0.75) & (sp[hidx] > 0.5) & (near > 0.6)
bi = hidx[both]
lm = ((proj[src_i] @ LUM)[ik[both]] * wk[both]).sum(1); ld = proj[bi] @ LUM
sm = (sp[src_i][ik[both]] * wk[both]).sum(1); ok_ = sm > 0.5
Ld = np.zeros((H, W), np.float32); Lm = np.zeros((H, W), np.float32); Cv = np.zeros((H, W), np.float32)
pu_ = np.clip(np.round(uf[bi][ok_]).astype(int), 0, W - 1); pw_ = np.clip(np.round(wf[bi][ok_]).astype(int), 0, H - 1)
np.add.at(Ld, (pw_, pu_), ld[ok_]); np.add.at(Lm, (pw_, pu_), lm[ok_]); np.add.at(Cv, (pw_, pu_), 1)
SG = float(os.environ.get('DELIGHT_SIGMA', '7'))
Ldb, Lmb, Cvb = [cv2.GaussianBlur(x, (0, 0), SG) for x in (Ld, Lm, Cv)]
Gimg = np.where(Cvb > 0.02, np.clip(Lmb / np.maximum(Ldb, 1e-4), 1.0, 1.8), 1.0).astype(np.float32)
Gimg = 1 + float(os.environ.get('DELIGHT', '0.8')) * (cv2.GaussianBlur(Gimg, (0, 0), 3) - 1)
pg = ndimage.map_coordinates(Gimg, [wf, uf], order=1, mode='nearest').astype(np.float32)
mg = ndimage.map_coordinates(Gimg, [mpx[:, 1], mpx[:, 0]], order=1, mode='nearest').astype(np.float32)
proj = np.clip(proj * pg[:, None], 0, 1); mproj = np.clip(mproj * mg[:, None], 0, 1)
d['photo_g'] = pg; d['mirror_g'] = mg
print('delight gain mean', round(float(pg[bi].mean()), 3), 'max', round(float(Gimg.max()), 2))
Image.fromarray((np.clip(img * Gimg[..., None], 0, 1) * 255).astype(np.uint8)).save(dst.replace('.npz', '-delight.png'))

# --- skin left with neither view: smooth photo skin tone, keeping the Gaussian shading detail
left = head & ((sg > 0.5) | (core > 0.5)) & (wgt + mw < 0.6)
gsk = np.nonzero(head & (sp > 0.6) & (wgt > 0.75))[0]
if left.sum() and len(gsk) > 50:
    dk2, ik2 = cKDTree(v[gsk]).query(v[left], k=12)
    wk2 = 1.0 / (dk2 + 5e-3); wk2 /= wk2.sum(1, keepdims=True)
    tone = (proj[gsk][ik2] * wk2[..., None]).sum(1)
    gl = gc_adj[left] @ LUM
    detail = np.clip(gl / ((gc_adj[gsk][ik2] @ LUM) * wk2).sum(1).clip(0.05), 0.7, 1.2)
    keep = np.clip((wgt + mw)[left] / 0.6, 0, 1)[:, None]
    gc_adj[left] = np.clip(tone * detail[:, None], 0, 1) * (1 - keep) + gc_adj[left] * keep
    print('skin toned', int(left.sum()))

base = mproj * mw[:, None] + gc_adj * (1 - mw[:, None])
d['colors'] = (proj * wgt[:, None] + base * (1 - wgt[:, None])).astype(np.float32)
d['gauss_adj'] = gc_adj.astype(np.float32)
d['photo_w'] = wgt.astype(np.float32)
d['photo_px'] = np.stack([uf, wf], 1).astype(np.float32)   # in the 518 preprocessed frame
d['mirror_w'] = mw.astype(np.float32)
d['mirror_px'] = mpx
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
