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


def skin(cc):
    """Skin score from chromaticity, with a wide brightness band: highlights and shadowed skin
    count, black or grey hair, cloth and background do not."""
    ch = cc / (cc.sum(1, keepdims=True) + 1e-4); rch = ref / ref.sum()
    lr = (cc @ LUM) / (ref @ LUM)
    return np.exp(-((ch - rch) ** 2).sum(1) / 0.05 ** 2) * np.clip((lr - 0.3) / 0.2, 0, 1) * np.clip((3.2 - lr) / 0.4, 0, 1)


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
# Harmonic over the unphotographed head surface, with photographed vertices as the boundary
# (1 on skin, 0 elsewhere), so a hidden patch enclosed by skin scores high however large it is.
from scipy.sparse.linalg import splu
kn_ = head & (wgt > 0.5); un_ = np.nonzero(head & ~kn_)[0]
core = np.zeros(len(v), np.float32); core[kn_] = sp[kn_]
if len(un_):
    A_uu = Adj[un_][:, un_]; A_uk = Adj[un_][:, np.nonzero(kn_)[0]]
    dg_ = np.asarray(Adj[un_].sum(1)).ravel()   # neighbours outside the head count as 0
    core[un_] = splu((sp_.diags(dg_ + 1e-3) - A_uu).tocsc().astype(np.float64)).solve((A_uk @ sp[kn_]).astype(np.float64))
print('harmonic core: unphotographed', len(un_), 'raw>0.5', int((core[un_] > 0.5).sum()))
# Spatial test as well (the mesh is not one connected sheet): photographed surface close by is
# skin, and it lies on several sides of the vertex.
hs_ = np.ptp(v[head, 2])
kv_ = np.nonzero(kn_)[0][::3]
dkn, ikn = cKDTree(v[kv_]).query(v[un_], k=40, distance_upper_bound=0.12 * hs_)
okn = np.isfinite(dkn); ikn = np.where(okn, ikn, 0)
cnt = okn.sum(1)
frac = (sp[kv_][ikn] * okn).sum(1) / np.maximum(cnt, 1)
dirs = (v[kv_][ikn] - v[un_][:, None, :]); dirs /= np.linalg.norm(dirs, axis=2, keepdims=True) + 1e-9
spread = 1.0 - np.linalg.norm((dirs * okn[..., None]).sum(1), axis=1) / np.maximum(cnt, 1)
encl = (cnt >= 20) & (frac > 0.8) & (spread > 0.25)
print('spatially enclosed by skin', int(encl.sum()), 'head size', round(float(hs_), 3))
core[un_] = np.maximum(core[un_], np.where(encl, 1.0, 0.0))
core = np.where(head, np.clip((core - 0.5) / 0.2, 0, 1), 0).astype(np.float32)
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

# --- skin the camera could not see (beside the nose, behind spectacle lenses, the far cheek):
# membrane-interpolate the photographed skin across the mesh, so hidden patches continue the
# surrounding skin instead of showing the generator's shadows or a misplaced mirror image.
unk = head & ((sg > 0.5) | (core > 0.4)) & (wgt < 0.75)
srcm = head & (wgt >= 0.75) & (sp > 0.55)
for _ in range(2):   # grow over small non-skin specks (lens glare, frame shadows) inside the face core
    unk |= head & (core > 0.6) & (wgt < 0.75) & ((Adj @ unk.astype(np.float32)) > 0)
ui_ = np.nonzero(unk)[0]
if len(ui_) and srcm.sum() > 50:
    A_uu = Adj[ui_][:, ui_]; A_us = Adj[ui_][:, np.nonzero(srcm)[0]]
    dg = np.asarray(A_uu.sum(1)).ravel() + np.asarray(A_us.sum(1)).ravel()
    rhs = A_us @ proj[srcm]
    # weak pull to the local photographed skin tone keeps patches with no photographed border defined
    dk2, ik2 = cKDTree(v[srcm]).query(v[ui_], k=12)
    wk2 = 1.0 / (dk2 + 5e-3); wk2 /= wk2.sum(1, keepdims=True)
    tone = (proj[srcm][ik2] * wk2[..., None]).sum(1)
    lam = 0.02
    M = (sp_.diags(dg + lam) - A_uu).tocsc().astype(np.float64)
    fillc = splu(M).solve((rhs + lam * tone).astype(np.float64))
    shade = np.clip((gc_adj[ui_] @ LUM) / ((gc_adj[srcm][ik2] @ LUM) * wk2).sum(1).clip(0.05), 0.92, 1.05)
    gc_adj[ui_] = np.clip(fillc * shade[:, None], 0, 1)
    mw[ui_] = 0
    print('skin filled', len(ui_))

base = mproj * mw[:, None] + gc_adj * (1 - mw[:, None])
d['colors'] = (proj * wgt[:, None] + base * (1 - wgt[:, None])).astype(np.float32)
d['gauss_adj'] = gc_adj.astype(np.float32)
d['photo_w'] = wgt.astype(np.float32)
d['skin_fill'] = unk.astype(np.float32); d['head'] = head.astype(np.float32); d['sg'] = sg.astype(np.float32); d['sp'] = sp.astype(np.float32); d['core'] = core
d['photo_px'] = np.stack([uf, wf], 1).astype(np.float32)   # in the 518 preprocessed frame
d['mirror_w'] = mw.astype(np.float32)
d['mirror_px'] = mpx
# --- hair the camera could not see: the generator gives it a flat dark colour, which reads as a
# hood. Give it the portrait's own hair instead: a square of photographed hair, levelled and
# mirror-tiled, wrapped around the head (angle x height), shaded by the generator's colour.
if os.environ.get('PHOTO_FULL') and os.environ.get('HAIR', '1') == '1':
    from scipy.sparse.csgraph import connected_components
    pf_ = cv2.imread(os.environ['PHOTO_FULL']); Hp, Wp = pf_.shape[:2]
    hb0, hb1, hb2, hb3 = [float(x) for x in os.environ['BOX'].split(',')]
    kx_ = 518.0 / (hb2 - hb0); k1_ = 1024.0 / Wp
    # photographed hair: what the portrait shows above the top of the face, and whatever else of
    # the head outside the face has that colour (skin scores are no help with dark skin)
    Pl = np.load(os.environ['FACE_LM'])['lm'][:468].astype(np.float64)
    lx_ = (Pl[:, 0] * k1_ - hb0) * kx_; ly_ = (Pl[:, 1] * k1_ - hb1) * kx_
    hull = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(hull, cv2.convexHull(np.stack([lx_, ly_], 1).astype(np.int32)), 1)
    hull = cv2.dilate(hull, np.ones((9, 9), np.uint8))
    pix = (np.clip(np.round(wf).astype(int), 0, H - 1), np.clip(np.round(uf).astype(int), 0, W - 1))
    inface = hull[pix] > 0
    seen = head & (wgt > 0.75)
    ytop = float(wf[seen].min()) if seen.any() else 0.0
    # the upper half of what lies above the forehead is hair even with a high hairline
    top = seen & (wf < ytop + 0.5 * (ly_.min() - ytop)) & (np.abs(uf - np.median(lx_)) < 0.45 * np.ptp(lx_))
    hsrc = np.zeros(len(v), bool)
    if top.sum() > 200:
        hmean = np.median(proj[top], 0)
        hsrc = head & (wgt > 0.75) & ~inface & (np.linalg.norm(proj - hmean, axis=1) < 0.12)
    if hsrc.sum() > 400:
        hmean = np.median(proj[hsrc], 0); gmean = np.median(gc_adj[hsrc], 0)
        gskin = np.median(gc_adj[head & inface & (wgt > 0.75)], 0)
        zlo = v[:, 2].min() + 0.30 * np.ptp(v[:, 2])
        dh_ = np.linalg.norm(gc_adj - gmean, axis=1)
        cand = (v[:, 2] > zlo) & (dh_ < float(os.environ.get('HAIR_TOL', '0.16'))) & (dh_ < 0.7 * np.linalg.norm(gc_adj - gskin, axis=1)) & ~((wgt > 0.5) & inface)
        # not hair: skin the other logic already claims, and whatever mirrors onto photographed
        # skin (the far cheek and ear of a dark-skinned face are as dark as the hair)
        pskin0 = np.median(proj[seen & inface], 0)
        mirc = (proj[src_i][ik] * wk[..., None]).sum(1)
        mskin = (near > 0.5) & (np.linalg.norm(mirc - pskin0, axis=1) < np.linalg.norm(mirc - hmean, axis=1))
        far_skin = np.zeros(len(v), bool); far_skin[hidx[mskin]] = True
        far_skin &= (wgt < 0.5) & ~unk
        if abs(a_m - YAW[0]) > np.radians(40): far_skin[:] = False   # the symmetry plane is not to be trusted
        cand &= ~far_skin & ~unk & (core < 0.4)
        nr_ = np.zeros(len(v), np.float32); nr_[hidx] = near
        mw = np.where(far_skin, np.maximum(mw, nr_ * (1 - wgt)), mw).astype(np.float32)
        for _ in range(3): mw = np.where(far_skin, 0.5 * mw + 0.5 * (Adj @ mw) / deg, mw).astype(np.float32)
        d['mirror_w'] = mw; base = mproj * mw[:, None] + gc_adj * (1 - mw[:, None])
        print('far-side skin given the mirrored portrait', int(far_skin.sum()))
        ci = np.nonzero(cand)[0]
        ncomp, lab_ = connected_components(Adj[ci][:, ci], directed=False)
        inhead = np.bincount(lab_, weights=head[ci].astype(np.float64), minlength=ncomp)
        hairv = np.zeros(len(v), bool); hairv[ci] = inhead[lab_] > 200
        # how low the hair goes: the lowest photographed hair connected to the head's
        hp_ = cand & (wgt > 0.75) & ~inface & (np.linalg.norm(proj - hmean, axis=1) < float(os.environ.get('HAIR_PTOL', '0.10')))
        # long hair shows in the portrait beside the jaw; otherwise the hair ends at the nape
        fw_ = float(np.ptp(lx_)); ym, yc = float(ly_[13]), float(ly_.max()); beside = 0.0
        ph_all = (wgt > 0.75) & (np.linalg.norm(proj - hmean, axis=1) < 0.12)
        for sx, xj in ((-1, float(lx_.min())), (1, float(lx_.max()))):
            xa, xb = sorted((xj + sx * 0.06 * fw_, xj + sx * 0.30 * fw_))
            box = np.zeros((H, W), bool); sel_ = ph_all & (uf > xa) & (uf < xb) & (wf > ym) & (wf < yc)
            box[pix[0][sel_], pix[1][sel_]] = True
            beside = max(beside, float(box.sum()) / max((xb - xa) * (yc - ym), 1.0))
        zmouth = float(np.median(v[seen & (np.abs(wf - ym) < 3), 2])) if (seen & (np.abs(wf - ym) < 3)).any() else float(v[head, 2].min())
        longh = (beside > 0.25) if os.environ.get('HAIR_LONG', '') == '' else os.environ['HAIR_LONG'] == '1'
        if longh and (hp_ & hairv).sum() > 50:
            zhair = min(float(np.quantile(v[hp_ & hairv, 2], 0.02)), zmouth) - 0.04 * hs_
        else:
            zhair = zmouth
        hairv &= v[:, 2] > zhair
        if True:
            # strands: periodic noise, stretched along the hair's fall where the photographed hair
            # is straight, in the portrait's own range of hair colours
            # palette and strand direction from all the photographed hair, its sheen included
            pskin = np.median(proj[seen & inface], 0); dph = np.linalg.norm(proj - hmean, axis=1)
            hwide = seen & ~inface & (dph < 0.30) & (dph < 0.8 * np.linalg.norm(proj - pskin, axis=1)) & (v[:, 2] > zhair)
            if hwide.sum() < 400: hwide = hsrc
            ph = proj[hwide]; lh = ph @ LUM; o_ = np.argsort(lh)
            ps_ = ph[o_]; hw_ = max(len(o_) // 25, 1)
            pal = np.array([ps_[max(int(q * len(o_)) - hw_, 0): int(q * len(o_)) + hw_].mean(0) for q in (0.20, 0.60, 0.93)])
            # dark hair still needs readable strands away from the portrait's light: lift the sheen
            pal[2] = np.maximum(pal[2], pal[1] * 1.6 + 0.03); pal[0] = np.minimum(pal[0], pal[1] * 0.6)
            pal[2] = 0.3 * pal[2] + 0.7 * pal[1] * (pal[2] @ LUM) / max(float(pal[1] @ LUM), 1e-3)   # the sheen keeps the hair's own hue
            Mh = np.zeros((H, W), np.uint8)
            Mh[np.clip(np.round(wf[hwide]).astype(int), 0, H - 1), np.clip(np.round(uf[hwide]).astype(int), 0, W - 1)] = 1
            Mh = cv2.erode(cv2.morphologyEx(Mh, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), np.ones((5, 5), np.uint8))
            gry = cv2.GaussianBlur((img @ LUM).astype(np.float32), (0, 0), 1.0)
            gx_, gy_ = cv2.Sobel(gry, cv2.CV_32F, 1, 0), cv2.Sobel(gry, cv2.CV_32F, 0, 1)
            m_ = Mh > 0
            Jxx, Jyy, Jxy = [cv2.GaussianBlur(q_, (0, 0), 6)[m_].mean() if m_.any() else 0.0 for q_ in (gx_ * gx_, gy_ * gy_, gx_ * gy_)]
            coh = float(np.hypot(Jxx - Jyy, 2 * Jxy) / (Jxx + Jyy + 1e-9))      # 0 curly or cropped, 1 combed straight
            TS_ = 512; rng_h = np.random.default_rng(7)
            fy_, fx_ = np.meshgrid(np.fft.fftfreq(TS_) * TS_, np.fft.fftfreq(TS_) * TS_, indexing='ij')
            stretch = 10.0 if longh else 1.0                                  # long hair: strands down the tile; cropped or curly: fine grain
            rad = np.hypot(fx_, fy_ * stretch)
            spec = np.where(rad > 0, rad ** -1.1 * np.exp(-(rad / 90.0) ** 2) * (rad > (3 if longh else 24)), 0.0)
            nz = np.real(np.fft.ifft2(np.fft.fft2(rng_h.standard_normal((TS_, TS_))) * spec))
            nz = (nz - nz.mean()) / (nz.std() + 1e-9)
            tq = np.clip(0.5 + (0.26 if longh else 0.15) * nz, 0, 1)[..., None]
            tile = np.where(tq < 0.5, pal[0] + (pal[1] - pal[0]) * tq * 2, pal[1] + (pal[2] - pal[1]) * (tq - 0.5) * 2)
            Image.fromarray((np.clip(tile, 0, 1) * 255).astype(np.uint8)).save(dst.replace('.npz', '-hair.png'))
            # wrap: angle around the head's vertical axis (seam at the front, which the photo covers) x height
            cen = np.median(v[head][:, :2], 0); rel2 = v[:, :2] - cen
            front = np.array([-sn_ * -1.0, c_ * -1.0])                   # towards the portrait camera, in the mesh frame
            back = -front; side = np.array([-back[1], back[0]])
            phi = np.arctan2(rel2 @ side, rel2 @ back)
            Rh = float(np.median(np.linalg.norm(rel2[hairv & head], axis=1))) if (hairv & head).any() else 0.2
            NREP = 4                                                     # whole tiles around the head: no seam anywhere
            hu = phi / (2 * np.pi) * NREP; hv = v[:, 2] / (2 * np.pi * Rh / NREP)
            hw = hairv.astype(np.float32)
            for _ in range(4): hw = 0.5 * hw + 0.5 * (Adj @ hw) / deg
            hg = np.clip((gc_adj @ LUM) / max(float(gmean @ LUM), 1e-3), 0.0, 3.0)
            for _ in range(12): hg = 0.5 * hg + 0.5 * (Adj @ hg) / deg   # broad shading only
            hg = np.clip(hg, 0.6, 1.3).astype(np.float32)
            d['hair_uv'] = np.stack([hu, hv], 1).astype(np.float32); d['hair_w'] = np.clip(hw, 0, 1).astype(np.float32); d['hair_g'] = hg
            hc_ = np.clip(hmean[None] * hg[:, None], 0, 1)
            base = base * (1 - hw[:, None]) + hc_ * hw[:, None]
            d['colors'] = (proj * wgt[:, None] + base * (1 - wgt[:, None])).astype(np.float32)
            print('hair', int(hairv.sum()), 'vertices; beside the jaw', round(beside, 2), 'straightness', round(coh, 2), 'lowest', round((zhair - float(v[head, 2].min())) / hs_, 2), 'head below the head line; palette', np.round(pal, 2).tolist())
# --- standard face mesh: the fitted MediaPipe face (clean, symmetric topology) replaces the
# generator's face. Its texture comes straight from the portrait, with the far side mirrored.
if os.environ.get('FACE_LM'):
    import face_mask
    P = np.load(os.environ['FACE_LM'])['lm'][:468].astype(np.float64)
    photo_full = cv2.imread(os.environ['PHOTO_FULL']); Hp, Wp = photo_full.shape[:2]
    bx0, by0, bx1, by1 = [float(x) for x in os.environ['BOX'].split(',')]
    kx = 518.0 / (bx1 - bx0); k1 = 1024.0 / Wp
    lu = (P[:, 0] * k1 - bx0) * kx; lw = (P[:, 1] * k1 - by0) * kx; lz = P[:, 2] * k1 * kx
    # the same lighting gain the bust's photo texture gets, in portrait pixels
    Mg = np.array([[1 / (k1 * kx), 0, bx0 / k1], [0, 1 / (k1 * kx), by0 / k1]], np.float32)
    Gfull = cv2.warpAffine(Gimg, Mg, (Wp, Hp), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=1.0)
    T, wdir, (Vc, uvc, Fc, mirc), _ = face_mask.build(photo_full, P, gain=Gfull)
    cv2.imwrite(dst.replace('.npz', '-face.png'), T)
    # depth: MediaPipe gives relative depth in pixels; seat it on the generator's front surface
    li_ = (np.clip(np.round(lw).astype(int), 0, H - 1), np.clip(np.round(lu).astype(int), 0, W - 1))
    zg = zbuf[li_]; okz = np.isfinite(zg) & (wdir > 0.6); zg = np.where(np.isfinite(zg), zg, 0.0)
    zl = lz / s_
    # robust fit of depth scale, tilt and offset to the generator's surface where the photo shows skin
    spl = skin(bilinear(img, lu, lw)); print('face depth points', int(okz.sum()), 'on skin', int((okz & (spl > 0.4)).sum()))
    if (okz & (spl > 0.4)).sum() >= 150: okz &= spl > 0.4
    A_ = np.stack([zl, (lu - W / 2) / s_, (lw - H / 2) / s_, np.ones(len(zl))], 1); wz = okz.astype(np.float64)
    if okz.sum() < 12 or np.linalg.matrix_rank(A_[okz]) < 4:
        raise ValueError('insufficient independent face depth samples')
    for _ in range(8):
        co_ = np.linalg.lstsq(A_ * wz[:, None], zg * wz, rcond=None)[0] if True else None
        co_[0] = np.clip(co_[0], 0.85, 1.25); co_[1:3] = np.clip(co_[1:3], -0.45, 0.45)
        res_ = np.where(okz, zg - A_ @ co_, 0.0); co_[3] += np.median(res_[okz]); res_ = np.where(okz, zg - A_ @ co_, 0.0)
        wz = okz / (1.0 + (res_ / 0.008) ** 2)
    a_d = float(co_[0]); Yc = A_ @ co_
    print('face depth fit', np.round(co_, 3))
    pf = p[3] / (p[3] + Yc) if p[3] > 0 else np.ones_like(Yc)
    Mc = np.stack([(lu - W / 2 - p[1]) / (s_ * pf), Yc, -(lw - H / 2 - p[2]) / (s_ * pf)], 1)
    Mv = np.stack([c_ * Mc[:, 0] - sn_ * Mc[:, 1], sn_ * Mc[:, 0] + c_ * Mc[:, 1], Mc[:, 2]], 1)   # mesh frame
    print('face mesh depth scale', round(a_d, 2), 'fit residual', round(float(np.median(np.abs(zg[okz] - Yc[okz]))), 4))
    # for the fitted head (head_fit.py): the landmarks in the mesh frame and the portrait camera
    d['lm_mesh'] = Mv.astype(np.float32)
    d['cam'] = np.array([s_, p[1], p[2], p[3], c_, sn_, W, H, kx, k1, bx0, by0], np.float64)
    d['gain_img'] = Gimg.astype(np.float16)
    d['head_height'] = np.float32(hs_)
    from seam import cheek_support, rim_matches, face_plane
    # Use the fitted face in mesh space to recover unobserved skin missed by
    # generator colour classification. Transfer only broad tone, never features.
    _dbg = {}
    cheek = cheek_support(Mv, mirc, v, vn, srcm, head & (wgt < 0.5) & ~unk, reach=float(os.environ.get('CHEEK_REACH', '0.065')), debug=_dbg)
    if _dbg:
        nb_ = _dbg['band'] > 0
        print('face cheek band', int(nb_.sum()), 'of hidden', len(_dbg['ids']), 'unk in head', int((head & unk & (wgt < 0.5)).sum()),
              '| dist q25/50/75', np.round(np.quantile(_dbg['dist'][nb_], [.25, .5, .75]), 3) if nb_.any() else None,
              '| agreement q25/50/75', np.round(np.quantile(_dbg['agreement'][nb_], [.25, .5, .75]), 2) if nb_.any() else None)
    patch = np.flatnonzero(cheek > 0)
    if len(patch) and srcm.sum() >= 12:
        axis, offset = face_plane(Mv, mirc)
        reflected = v[patch] - 2 * (v[patch] @ axis - offset)[:, None] * axis
        dist, ix = cKDTree(v[srcm]).query(reflected, k=12)
        weights = 1 / (dist + 0.005)
        weights /= weights.sum(axis=1, keepdims=True)
        tone = (proj[srcm][ix] * weights[..., None]).sum(axis=1)
        strength = cheek[patch].astype(np.float32)
        for key in ('mirror_w', 'hair_w'):
            if key in d:
                d[key][patch] *= 1 - strength
        for key in ('gauss_adj', 'colors'):
            old = d[key][patch]
            d[key][patch] = old + strength[:, None] * (tone - old)
    d['cheek_support'] = cheek.astype(np.float32)
    print('face cheek support', len(patch), 'strong', int((cheek > 0.75).sum()))
    # drop the outermost ring (hairline, jaw edge): the generator keeps those
    def boundary(F_):
        E_ = np.sort(np.concatenate([F_[:, [0, 1]], F_[:, [1, 2]], F_[:, [2, 0]]]), 1)
        ue, ct = np.unique(E_, axis=0, return_counts=True)
        return np.unique(ue[ct == 1])
    Fk = Fc[~np.isin(Fc, boundary(Fc)).any(1)]
    bnd = boundary(Fk)
    fnm = np.cross(Mv[Fk[:, 1]] - Mv[Fk[:, 0]], Mv[Fk[:, 2]] - Mv[Fk[:, 0]])
    to_cam = np.array([c_ * 0 - sn_ * -1.0, sn_ * 0 + c_ * -1.0, 0.0])   # camera direction (-Y in the camera frame) in the mesh frame
    if np.median(fnm @ to_cam) < 0: Fk = Fk[:, ::-1]
    mn = face_mask.vnormals(Mv, Fk)
    # Seam: the generator's surface is shrink-wrapped to sit just under the mask's outer ring and
    # eased back to its own shape over a few centimetres beyond it; what the mask's interior
    # covers is removed.
    eps_ = 0.006 * hs_
    # rings in from the mask's edge, per vertex; only what lies two rings in is cut away, so the
    # decimated generator surface always overlaps the mask's rim
    dep = np.full(len(Mv), 99); dep[bnd] = 0
    for k_ in range(1, 4):
        nx = np.unique(Fk[(dep[Fk] == k_ - 1).any(1)]); dep[nx[dep[nx] == 99]] = k_
    fdep = dep[Fk].min(1); inner_f = fdep >= 2
    # the mask's rim is laid onto the generator's own surface (and the next rings eased towards
    # it), so its edge is flush with the head instead of standing proud of it
    nrm_v = normals_of(v); tv_ = cKDTree(v)
    ring = np.nonzero(dep <= 2)[0]
    dq, iq = tv_.query(Mv[ring], k=12)
    agree = (nrm_v[iq] * mn[ring][:, None, :]).sum(2) > 0.2
    if 'hair_w' in d:
        agree &= d['hair_w'][iq] < 0.5
    first, has = rim_matches(dq, agree, hs_)
    off = np.where(has[:, None], v[iq[np.arange(len(ring)), first]] - Mv[ring], 0.0)
    amt = np.array([1.0, 0.6, 0.25])[dep[ring]]
    # ease along the mask so neighbouring rim vertices do not land on different surfaces
    offs = np.zeros_like(Mv); offs[ring] = off * amt[:, None]
    nbA = sp_.coo_matrix((np.ones(len(Fk) * 6), (np.r_[Fk[:, 0], Fk[:, 1], Fk[:, 1], Fk[:, 2], Fk[:, 2], Fk[:, 0]], np.r_[Fk[:, 1], Fk[:, 0], Fk[:, 2], Fk[:, 1], Fk[:, 0], Fk[:, 2]])), shape=(len(Mv),) * 2).tocsr()
    nbd = np.asarray(nbA.sum(1)).ravel() + 1e-9
    for _ in range(3): offs[ring] = (0.5 * offs + 0.5 * (nbA @ offs) / nbd[:, None])[ring]
    Mv = Mv + offs + 0.0015 * hs_ * mn * (dep <= 2)[:, None]
    mn = face_mask.vnormals(Mv, Fk)
    # and its colour meets the head's there: the mask's own texture is eased to the colour the
    # bust has under each rim vertex, fading out over three rings
    TSf = T.shape[0]; Tb = cv2.GaussianBlur(T, (0, 0), 5).astype(np.float32)[..., ::-1] / 255.0
    tu_ = np.clip((uvc[:, 0] * TSf).astype(int), 0, TSf - 1); tv2_ = np.clip(((1 - uvc[:, 1]) * TSf).astype(int), 0, TSf - 1)
    gn_ = np.ones((len(Mv), 3))
    gcol = d['colors'][iq[np.arange(len(ring)), first]].astype(np.float64)
    ratio = (gcol + 0.02) / (Tb[tv2_[ring], tu_[ring]] + 0.02)
    same = ((ratio @ LUM) > 0.6) & ((ratio @ LUM) < 1.6)            # the same material under the rim; hair there is left alone
    ratio = np.where(same[:, None], np.clip(ratio, 0.6, 1.6), 1.0)
    gn_[ring] = np.where(has[:, None], ratio ** np.array([1.0, 0.55, 0.2])[dep[ring]][:, None], 1.0)
    for _ in range(2): gn_[ring] = (0.5 * gn_ + 0.5 * (nbA @ gn_) / nbd[:, None])[ring]
    Rg, covg, _ = face_mask.raster(np.stack([uvc[:, 0] * TSf, (1 - uvc[:, 1]) * TSf], 1), Fc, gn_.astype(np.float32), (TSf, TSf))
    Gt = np.where(covg[..., None] > 0, Rg[..., :3], 1.0).astype(np.float32)
    T = np.clip(T.astype(np.float32) * cv2.GaussianBlur(Gt, (0, 0), 2)[..., ::-1], 0, 255).astype(np.uint8)
    cv2.imwrite(dst.replace('.npz', '-face.png'), T)
    print('rim laid on the head:', int(has.sum()), 'of', len(ring), 'ring vertices; mean move', round(float(np.linalg.norm(offs[ring], axis=1).mean() / hs_), 3), 'head')
    def samples(F_, n_=5):
        bar = np.array([[i, j, n_ - i - j] for i in range(n_ + 1) for j in range(n_ + 1 - i)], np.float64) / n_
        pts = np.einsum('kb,fbc->fkc', bar, Mv[F_]).reshape(-1, 3)
        nr = np.einsum('kb,fbc->fkc', bar, mn[F_]).reshape(-1, 3)
        return pts, nr / (np.linalg.norm(nr, axis=1, keepdims=True) + 1e-9)
    (S_in, N_in), (S_out, N_out) = samples(Fk[inner_f]), samples(Fk[~inner_f])
    S_all = np.concatenate([S_in, S_out]); N_all = np.concatenate([N_in, N_out])
    npt = len(S_out) // int((~inner_f).sum())
    E_all = np.concatenate([np.full(len(S_in), 0.02 * hs_), np.repeat(np.where(fdep[~inner_f] == 0, eps_, 0.014 * hs_), npt)])
    dS, iS = cKDTree(S_all).query(v)
    rel = v - S_all[iS]; hgt = (rel * N_all[iS]).sum(1)
    lat = np.linalg.norm(rel - hgt[:, None] * N_all[iS], axis=1)
    # removed only where the vertex sits squarely under the mask's interior; anything off its
    # edge (under the chin, beside the jaw) stays, so no view looks into the hollow bust
    # (and whatever inner surface the generator left up to a fifth of a head behind the mask:
    # with the skin in front of it gone it would be laid out and baked as if it were visible)
    covered = (iS < len(S_in)) & (lat < 0.012 * hs_) & (dS < 0.06 * hs_)
    wl = np.clip(1.0 - np.maximum(lat - 0.01 * hs_, 0) / (0.12 * hs_), 0, 1) ** 2
    wh = np.clip(2.0 - np.abs(hgt) / (0.05 * hs_), 0, 1)
    wf_ = np.clip(((vn * N_all[iS]).sum(1) + 0.1) / 0.4, 0, 1)
    mv_ = ~covered & (hgt > -E_all[iS])   # only ever pushed back under the mask; the skirt closes what is left
    print('seam: moved', int((mv_ & (wl * wh * wf_ > 0.5)).sum()), 'removed', int(covered.sum()))
    v = v - np.where(mv_, (hgt + E_all[iS]) * wl * wh * wf_, 0.0)[:, None] * N_all[iS]
    f = f[~covered[f].any(1)]
    d['vertices'] = v.astype(np.float32); d['faces'] = f
    used = np.unique(Fk); remap = np.full(len(Mv), -1); remap[used] = np.arange(len(used))
    FV = Mv[used]; FF = remap[Fk]; FUV = uvc[used]
    # a skirt: the mask's rim turned back into the head, so no angle sees a gap behind its edge
    E3 = np.concatenate([FF[:, [0, 1]], FF[:, [1, 2]], FF[:, [2, 0]]])
    key = np.sort(E3, 1); _, inv_, cnt_ = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    be = E3[cnt_[inv_.ravel()] == 1]
    rim = np.unique(be); rmap = np.full(len(FV), -1); rmap[rim] = len(FV) + np.arange(len(rim))
    nrm_ = mn[used][rim]; nrm_ /= np.linalg.norm(nrm_, axis=1, keepdims=True) + 1e-9
    FV = np.concatenate([FV, FV[rim] - 0.07 * hs_ * nrm_]); FUV = np.concatenate([FUV, FUV[rim]])
    FF = np.concatenate([FF, np.stack([be[:, 1], be[:, 0], rmap[be[:, 0]]], 1), np.stack([be[:, 1], rmap[be[:, 0]], rmap[be[:, 1]]], 1)])
    frw = np.concatenate([np.array([1.0, 0.6, 0.25, 0.0])[np.minimum(dep[used], 3)], np.ones(len(rim))])
    d['face_skirt_of'] = rim.astype(np.int32)                      # each skirt vertex is shaded like its rim vertex
    d['face_ring'] = frw.astype(np.float32)                       # how far each vertex takes the bust's shading normal
    d['face_v'] = FV.astype(np.float32); d['face_f'] = FF.astype(np.int32); d['face_uv'] = FUV.astype(np.float32)
    print('face mesh', len(used), 'vertices', len(Fk), 'triangles; generator faces removed under it', int(covered.sum()), 'vertices')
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
