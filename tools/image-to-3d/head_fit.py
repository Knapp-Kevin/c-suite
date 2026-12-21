"""Fit the anatomical head template to one portrait and texture it as one continuous skin surface.

  PHOTO_FULL=<portrait> [HAIR_TEX=<tile.png>] python head_fit.py <proj.npz> <head_template.npz> <out-head.npz>

<proj.npz> is project_portrait.py's output (it carries the MediaPipe landmarks in the mesh frame, the
portrait camera and the generator's mesh).  The template (MakeHuman hm08, CC0) owns the face, temples,
ears, cranium, jaw and neck; the landmarks constrain its face, the generator's outer surface gives the
volume of the hair and the width of the neck.  ->  <out-head.npz> (vertices, triangles, atlas uvs,
normals, which generator vertices to keep) and <out-head>.png (the head's part of the atlas, sRGB).

Texture, all in linear RGB: where the camera saw the surface, the photo; where it saw the mirror-image
point, the photo of that; elsewhere skin takes the broad tone carried over the surface from the skin
that was seen, and hair takes the generated strand tile.  Which of the two an unseen point is, is
decided per vertex (seen points by their colour, the rest by spreading that over the surface from an
anatomical prior), so hair colour cannot leak onto skin or the other way round."""
import sys, os, numpy as np, cv2
from scipy.spatial import cKDTree
from scipy import ndimage
import headlib as hl
from face_mask import raster

src, tmpl, dst = sys.argv[1:4]
d = np.load(src); T = np.load(tmpl)
HW, HH, AW, AH = 1280, 1024, 2048, 1024                    # the head's part (left) of the atlas: head island on top, neck island bottom right
HEAD_H, FRONT_W = 690, 860                                 # under the head island, left: room for the front of the clothes
s_, p1, p2, p3, c_, sn_, W, H, kx, k1, bx0, by0 = d['cam']
LUM = np.array([0.2126, 0.7152, 0.0722])


def to_px(X):
    """Mesh frame -> portrait pixels (x, y) and depth along the view."""
    xc = c_ * X[:, 0] + sn_ * X[:, 1]; yc = -sn_ * X[:, 0] + c_ * X[:, 1]
    pf = p3 / (p3 + yc) if p3 > 0 else 1.0
    u = xc * s_ * pf + W / 2 + p1; w = -X[:, 2] * s_ * pf + H / 2 + p2
    return (u / kx + bx0) / k1, (w / kx + by0) / k1, yc


def sample(im, x, y):
    hh_, ww_ = im.shape[:2]; x = np.clip(x, 0, ww_ - 1.001); y = np.clip(y, 0, hh_ - 1.001)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); ax = (x - x0); ay = (y - y0)
    if im.ndim == 3: ax, ay = ax[:, None], ay[:, None]
    return im[y0, x0] * (1 - ax) * (1 - ay) + im[y0, x0 + 1] * ax * (1 - ay) + im[y0 + 1, x0] * (1 - ax) * ay + im[y0 + 1, x0 + 1] * ax * ay


# ---- the portrait, linear, with the lighting gain the rest of the bust gets ----
bgr = cv2.imread(os.environ['PHOTO_FULL']); Hp, Wp = bgr.shape[:2]
Mg = np.array([[1 / (k1 * kx), 0, bx0 / k1], [0, 1 / (k1 * kx), by0 / k1]], np.float32)
gain = cv2.warpAffine(d['gain_img'].astype(np.float32), Mg, (Wp, Hp), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=1.0)
srgb = np.clip(bgr[:, :, ::-1].astype(np.float32) / 255.0 * gain[..., None], 0, 1)
lin = hl.srgb_to_lin(srgb).astype(np.float32)
lin_lo = cv2.GaussianBlur(lin, (0, 0), 14)                 # broad pigmentation, no features
fg = cv2.warpAffine((d['preprocessed'].sum(-1) > 0).astype(np.float32), Mg, (Wp, Hp), flags=cv2.INTER_LINEAR)
fg = cv2.erode((fg > 0.5).astype(np.uint8), np.ones((7, 7), np.uint8)).astype(np.float32)

# ---- fit: similarity on the landmarks, then a smooth warp that dies away behind the face ----
v0, f = T['v'].astype(float), T['f'].astype(int); mir = T['mirror']
B = (v0[f[T['lm_tri']]] * T['lm_bary'][..., None]).sum(1); Tg = d['lm_mesh'].astype(float)
s, R, t = hl.umeyama(B, Tg)
vs = s * v0 @ R.T + t; Bs = s * B @ R.T + t
full, aff = hl.rbf_warp(Bs, Tg - Bs, vs, smooth=0.004 * s)
dn = cKDTree(Bs).query(vs)[0] / s
fall = 1 - np.clip((dn - 0.10) / 0.30, 0, 1) ** 2 * (3 - 2 * np.clip((dn - 0.10) / 0.30, 0, 1))
aff_only = float(os.environ.get('HEAD_AFFINE', '0.5'))     # how much of the face's overall stretch the skull follows
v = vs + aff * aff_only + fall[:, None] * (full - aff * aff_only)
lm_fit = (v[f[T['lm_tri']]] * T['lm_bary'][..., None]).sum(1)
print('head fit: scale', round(float(s), 4), 'landmark residual after warp (head heights)', round(float(np.linalg.norm(lm_fit - Tg, axis=1).mean() / s), 4),
      'affine stretch', np.round(np.linalg.svd(np.eye(3) + np.linalg.lstsq(np.c_[np.ones(len(vs)), vs], aff, rcond=None)[0][1:].T)[1], 3))
view = np.array([sn_, -c_, 0.0])                            # towards the portrait camera
n = hl.vertex_normals(v, f)
if (n[f[T['lm_tri']][:, 0]] @ view).mean() < 0: view = -view

# ---- anatomical prior: where a scalp usually is (template coordinates: head height 1, centre 0) ----
az = np.degrees(np.arctan2(np.abs(v0[:, 0]), -v0[:, 1]))
zline = np.interp(az, [0, 55, 80, 110, 150, 180], [0.30, 0.27, 0.12, 0.03, -0.17, -0.22])
prior = np.clip((v0[:, 2] - zline) / 0.07 + 0.5, 0, 1)
ear = (np.abs(v0[:, 0]) > float(os.environ.get('EAR_X', '0.335'))) & (v0[:, 2] < 0.14) & (v0[:, 2] > -0.2)
prior[ear] = 0
neckv = np.clip((-0.40 - v0[:, 2]) / 0.08, 0, 1) * (v0[:, 1] > -0.30)            # under the jaw and down
cap = T['label'] >= 3


EXTRA = []                                                  # (vertices, triangles) that also hide the head: the hair sheet
def seen(vv, nn):
    """Per vertex: portrait pixel, how well the camera saw it (0..1), and whether a nearer part of the head hides it."""
    x, y, z = to_px(vv)
    ff = f
    if EXTRA:
        ex, ey, ez = to_px(EXTRA[0][0]); ff = np.concatenate([f, EXTRA[0][1] + len(vv)])
        x, y, z = np.concatenate([x, ex]), np.concatenate([y, ey]), np.concatenate([z, ez])
    S = 4; zb = np.full((Hp // S + 1, Wp // S + 1), np.inf, np.float32)
    r_ = raster(np.stack([x, y], 1) / S, ff, z[:, None].astype(np.float32), zb.shape, z=z)
    zimg = r_[0][..., 0].copy(); zimg[~r_[1]] = np.inf
    return x[:len(vv)], y[:len(vv)], z[:len(vv)], zimg, S


def visibility(pos, nrm, zimg, S):
    x, y, z = to_px(pos)
    xi = np.clip((x / S).astype(int), 0, zimg.shape[1] - 1); yi = np.clip((y / S).astype(int), 0, zimg.shape[0] - 1)
    zmin = ndimage.minimum_filter(zimg, 3)[yi, xi]
    vis = (z <= zmin + float(os.environ.get('VIS_TOL', '0.08')) * s) & (x > 1) & (y > 1) & (x < Wp - 2) & (y < Hp - 2)
    facing = nrm @ view
    w = np.clip((facing - 0.12) / 0.38, 0, 1); w = w * w * (3 - 2 * w)
    return x, y, w * vis


# ---- colour models from the portrait ----
x, y, z, zimg, S = seen(v, n)
_, _, wv = visibility(v, n, zimg, S)
inner = np.zeros(len(v), bool)                              # the face proper: inside the landmark outline
hull = cv2.convexHull(np.stack(to_px(Tg)[:2], 1).astype(np.float32))
inner = np.array([cv2.pointPolygonTest(hull, (float(a), float(b)), False) >= 0 for a, b in zip(x, y)]) & (wv > 0.3)
SKIN_LM = [50, 280, 205, 425, 101, 330, 118, 347, 36, 266, 6, 197, 195]
lx, ly, _ = to_px(Tg[SKIN_LM]); skin_ref = np.median(sample(srgb, lx, ly), 0)
if os.environ.get('HAIR_TEX') and os.path.exists(os.environ['HAIR_TEX']):
    tile = cv2.imread(os.environ['HAIR_TEX'])[:, :, ::-1].astype(np.float32) / 255.0
else:
    tile = np.full((64, 64, 3), 0.12, np.float32)
hair_ref = tile.reshape(-1, 3).mean(0)


def skin_score(cc):
    ch = cc / (cc.sum(1, keepdims=True) + 1e-4); rch = skin_ref / skin_ref.sum()
    lr = (cc @ LUM) / (skin_ref @ LUM)
    return np.exp(-((ch - rch) ** 2).sum(1) / 0.05 ** 2) * np.clip((lr - 0.3) / 0.2, 0, 1) * np.clip((3.2 - lr) / 0.4, 0, 1)


def toned(mask):
    """Broad tone of one material only: a blur that ignores everything outside the mask."""
    mk = mask.astype(np.float32); den = cv2.GaussianBlur(mk, (0, 0), 14)
    out = cv2.GaussianBlur(lin * mk[..., None], (0, 0), 14) / np.maximum(den, 1e-3)[..., None]
    return np.where((den > 0.08)[..., None], out, lin_lo), den


_sb = cv2.GaussianBlur(srgb, (0, 0), 2).reshape(-1, 3)
_sk = skin_score(_sb).reshape(Hp, Wp)
_dh = np.linalg.norm(_sb - hair_ref, axis=1).reshape(Hp, Wp); _ds = np.linalg.norm(_sb - skin_ref, axis=1).reshape(Hp, Wp)
skin_lo, skin_den = toned((_sk > 0.5) & (fg > 0.5))
hair_lo, hair_den = toned((_sk < 0.25) & (_dh < _ds) & (_dh < 0.30) & (fg > 0.5))


def owner_from_photo(px, py):
    """1 hair, 0 skin, nan neither (cloth, background, glasses) for portrait samples."""
    cc = sample(cv2.GaussianBlur(srgb, (0, 0), 3), px, py); sk = skin_score(cc)
    dh = np.linalg.norm(cc - hair_ref, axis=1); ds = np.linalg.norm(cc - skin_ref, axis=1)
    out = np.full(len(px), np.nan)
    out[sk > 0.5] = 0
    out[(sk < 0.25) & (dh < ds) & (dh < 0.30)] = 1
    out[sample(fg, px, py) < 0.5] = np.nan
    return out


def ownership(vv, nn, zimg, S):
    """Hair (1) or skin (0) for every vertex: the portrait where it saw the vertex or its mirror twin, the prior
    where the prior is sure, and a smooth spread of those over the surface for the rest."""
    px, py, wd = visibility(vv, nn, zimg, S)
    lab = owner_from_photo(px, py); lab[wd < 0.5] = np.nan
    lab[inner | cap | ear] = 0                              # brows, lashes, lips, beard: the face's own
    lab[(v0[:, 2] < -0.42) & ~inner] = 0                    # the neck is skin; long hair hangs over it as its own sheet
    lab[(lab == 1) & (v0[:, 2] < zline - 0.12) & (az < 120)] = np.nan   # shadow under the jaw or behind the ear is not hair
    lab[np.isnan(lab) & (wd >= 0.5) & (neckv > 0.5)] = np.nan
    ml = lab[mir]; use_m = np.isnan(lab) & ~np.isnan(ml) & (wd < 0.5)
    lab[use_m] = ml[use_m]
    lab[np.isnan(lab) & (prior > 0.97)] = 1                 # where a scalp is, unless the portrait showed otherwise
    lab[np.isnan(lab) & (prior < 0.03)] = 0                 # face, jaw, neck and nape
    known = ~np.isnan(lab)
    h = hl.harmonic(len(vv), f, known, np.where(known, lab, prior))[:, 0]
    return np.clip(h, 0, 1), wd, known


h, wd, known = ownership(v, n, zimg, S)
print('owner: seen', int((wd >= 0.5).sum()), 'of', len(v), 'vertices; hair', int((h > 0.5).sum()), 'skin', int((h <= 0.5).sum()))

# ---- volume: the generator's outer surface gives the hair mass and the neck's width ----
gv = d['vertices'].astype(float); gtree = cKDTree(gv)
gskin = d['sp'] > 0.4 if 'sp' in d.files else np.ones(len(gv), bool)
steps = np.linspace(-0.08, float(os.environ.get('HAIR_REACH', '0.24')), 40) * s
def envelope(tree, sel, rad):
    out = np.full(len(v), np.nan)
    for i in np.flatnonzero(sel):
        dd = tree.query(v[i] + steps[:, None] * n[i])[0]
        occ = np.flatnonzero(dd < rad * s)
        if len(occ): out[i] = steps[occ[-1]]
    return out
hair_sel = (h > 0.3) & ~ear & ~cap
env = envelope(gtree, hair_sel, 0.02)
disp = np.where(np.isnan(env), 0.0, env) * np.clip((h - 0.3) / 0.4, 0, 1)
inv = lambda X: ((X - t) @ R) / s                           # mesh frame -> template coordinates
fwd = lambda X0: s * X0 @ R.T + t
hpts = inv(gv[d['hair_w'] > 0.5]) if 'hair_w' in d.files else np.zeros((0, 3))
z_bot = float(np.quantile(hpts[:, 2], 0.03)) if len(hpts) > 500 else 0.0
LONG = (z_bot < -0.5) if os.environ.get('HAIR_SHEET', '') == '' else os.environ['HAIR_SHEET'] == '1'
if LONG:   # the sheet carries the sides and back; the scalp only the crown's thickness
    disp = np.minimum(disp, np.interp(v0[:, 2], [0.0, 0.2, 0.35], [0.03, 0.07, 0.14]) * s)
cloth = (d['photo_w'] > 0.5) & (d['sp'] < 0.3) if 'sp' in d.files else np.zeros(len(gv), bool)   # the portrait shows it, and it is not skin
if gskin.sum() > 100:
    envn = envelope(cKDTree(gv[gskin]), (neckv > 0.2) & (h < 0.5), 0.025)
    disp += np.where(np.isnan(envn), 0.0, np.clip(envn, -0.06 * s, 0.06 * s)) * neckv * (h < 0.5)
disp = hl.smooth(disp, f, it=int(os.environ.get('VOL_SMOOTH', '2')), lam=0.5)[:, 0]
disp[inner | cap] = 0
v = v + disp[:, None] * n
# the foot of the neck flares towards the shoulders; inside clothes it must not: draw it in to a column
nk = (v0[:, 2] < -0.47) & ~(h > 0.5)
if nk.any():
    axis_pt = v[(v0[:, 2] < -0.40) & (v0[:, 2] > -0.50)].mean(0); up = R[:, 2]
    rel = v[nk] - axis_pt; along = rel @ up; radial = rel - along[:, None] * up
    r0 = np.median(np.linalg.norm(v[(v0[:, 2] < -0.42) & (v0[:, 2] > -0.48)] - axis_pt - ((v[(v0[:, 2] < -0.42) & (v0[:, 2] > -0.48)] - axis_pt) @ up)[:, None] * up, axis=1))
    rn = np.linalg.norm(radial, axis=1); lim = r0 * 1.05
    v[nk] = axis_pt + along[:, None] * up + radial * np.minimum(1.0, lim / np.maximum(rn, 1e-9))[:, None]
n = hl.vertex_normals(v, f)
print('volume: hair vertices moved out by (median, max head heights)', round(float(np.median(disp[hair_sel]) / s), 3), round(float(disp.max() / s), 3),
      '; no surface found for', int(np.isnan(env[hair_sel]).sum()), 'of', int(hair_sel.sum()))

# ---- long hair: one sculpted sheet (hair_mass.py) ----
hair = None
if LONG:
    import hair_mass
    nodes, hvalid, htri, hpar = hair_mass.build(hpts, inv(v), max(z_bot, -0.80))
    hv_m = fwd(nodes.reshape(-1, 3)); hn_m = hl.vertex_normals(hv_m, htri)
    hair = dict(v=hv_m, f=htri, n=hn_m, par=hpar.reshape(-1, 2), shape=nodes.shape[:2])
    EXTRA.append((hv_m, htri))
    print('hair sheet:', len(htri), 'triangles; reaches', round(z_bot, 2), 'head heights below the head centre; widest', round(float(np.hypot(nodes[..., 0], nodes[..., 1])[hvalid].max()), 2))

# ---- which of the generator's vertices the head replaces ----
hd, hi_ = cKDTree(v).query(gv); sd = ((gv - v[hi_]) * n[hi_]).sum(1)
low = v0[hi_, 2] < float(os.environ.get('NECK_KEEP_Z', '-0.62'))        # by the collar the generator's cloth stays
replace = (hd < 0.30 * s) & (sd < float(os.environ.get('HEAD_SKIN', '0.045')) * s) & ~low
if 'sp' in d.files: replace |= (hd < 0.12 * s) & (d['sp'] > 0.5) & ~low                    # the generator's own skin near the head
# Around the neck the collar stays whole and the generator's neck goes.  Skin is told from cloth by the
# portrait where it shows the vertex and by the generator's own colours where it does not; above the
# collar's top edge (found per direction round the neck from the photographed cloth, carried round the
# back from the sides) nothing of the generator's stays.
ctr = v[(v0[:, 2] < -0.35) & (v0[:, 2] > -0.6)].mean(0)
ga = np.arctan2(gv[:, 0] - ctr[0], gv[:, 1] - ctr[1]); nb_ = 36; gb = ((ga + np.pi) / (2 * np.pi) * nb_).astype(int) % nb_
zone = (v0[hi_, 2] < -0.30) & (hd < 0.30 * s)
pw_ = d['photo_w'] > 0.5
skin_any = np.where(pw_, d['sp'] > 0.5, (d['sg'] > 0.4) | (d['core'] > 0.4)) if 'sg' in d.files else np.zeros(len(gv), bool)
# skin under the chin is in shadow and scores as cloth; it still has skin's hue (red over green over blue)
gc_ = d['colors'].astype(np.float32)
skin_any |= (gc_[:, 0] > gc_[:, 1] * 1.08) & (gc_[:, 1] > gc_[:, 2] * 1.05) & (sd < 0.02 * s)
if 'sg' in d.files: skin_any |= (d['sg'] > 0.5) | (d['core'] > 0.5)
top = np.full(nb_, np.nan)
for k_ in range(nb_):
    mk = zone & cloth & (gb == k_) & (hd < 0.2 * s)
    if mk.sum() > 30: top[k_] = np.quantile(gv[mk, 2], 0.95)
collar = zone & ~skin_any
if np.isfinite(top).sum() >= 3:
    ok_ = np.flatnonzero(np.isfinite(top)); xs_ = np.concatenate([ok_ - nb_, ok_, ok_ + nb_])
    top = np.interp(np.arange(nb_), xs_, np.tile(top[ok_], 3)); top = ndimage.uniform_filter1d(top, 5, mode='wrap')
    collar &= gv[:, 2] <= top[gb] + 0.01 * s
    print('collar: top edge found in', len(ok_), 'of', nb_, 'directions; kept', int(collar.sum()), 'of', int(zone.sum()), 'vertices by the neck')
else:
    print('collar: no photographed cloth by the neck; kept', int(collar.sum()), 'of', int(zone.sum()), 'vertices by the neck')
replace = np.where(zone, ~collar, replace)
pull = np.zeros(len(v))
# the neck stays inside what is left of the collar: pull it in to just under the cloth (applied after
# texturing, so the portrait still lands where the neck was fitted)
if collar.sum() > 50:
    kt = cKDTree(gv[collar]); st2 = np.linspace(-0.07, 0.14, 43) * s; pull = np.zeros(len(v))
    for i in np.flatnonzero((v0[:, 2] < -0.36) & (h < 0.5)):
        occ = np.flatnonzero(kt.query(v[i] + st2[:, None] * n[i])[0] < 0.018 * s)
        if len(occ): pull[i] = min(0.0, st2[occ[0]] - 0.02 * s)
    pull = np.minimum(pull, hl.smooth(pull, f, it=1, lam=0.5)[:, 0])
    print('neck: drawn in under the collar at', int((pull < 0).sum()), 'vertices, by up to', round(float(-pull.min() / s), 3), 'head heights')
if LONG: replace |= (d['hair_w'] > 0.35) & (inv(gv)[:, 2] > float(os.environ.get('HAIR_KEEP_Z', '-0.60')))   # the generator's hair shell gives way to the sheet; hair lying on the shoulders stays
keep = ~replace
print('generator vertices replaced by the head', int(replace.sum()), 'of', len(gv))

# ---- texture ----
x, y, z, zimg, S = seen(v, n)
h, wd, known = ownership(v, n, zimg, S)
px, py, _ = visibility(v, n, zimg, S)
# broad skin tone over the whole skin surface, from the skin the camera saw (directly or as a mirror twin)
tone_s = sample(skin_lo, px, py); sk_ok = (wd > 0.6) & (skin_score(hl.lin_to_srgb(tone_s)) > 0.4) & (h < 0.3) & ~cap
m_ok = ~sk_ok & sk_ok[mir]
tone = np.where(sk_ok[:, None], tone_s, tone_s[mir]); tk = sk_ok | m_ok
tone = np.exp(hl.harmonic(len(v), f, tk, np.log(np.maximum(tone, 1e-4))))
tone = np.exp(hl.smooth(np.log(tone), f, it=2, lam=0.5, mask=(~sk_ok).astype(float)))
# carried tone is pigmentation, not the portrait's cast shadow: unseen skin never falls far below the face's own level
tl_ = tone @ LUM; tmed = float(np.median(tl_[sk_ok])) if sk_ok.any() else float(np.median(tl_))
tone = tone * np.where(sk_ok, 1.0, np.maximum(1.0, 0.75 * tmed / np.maximum(tl_, 1e-4)))[:, None]
neck_ = v0[:, 2] < -0.42
tone[neck_] = tone[neck_] * np.maximum(1.0, 0.75 * tmed / np.maximum(tone[neck_] @ LUM, 1e-4))[:, None]
# the same for hair: its broad tone (grey at the temples, dark at the crown) carries over the scalp
htone_s = sample(hair_lo, px, py)
hk = (wd > 0.6) & (h > 0.7) & ~cap & (sample(hair_den, px, py) > 0.3); hk2 = ~hk & hk[mir]
htone = np.where(hk[:, None], htone_s, htone_s[mir])
if (hk | hk2).sum() > 10:
    htone = np.exp(hl.harmonic(len(v), f, hk | hk2, np.log(np.maximum(htone, 1e-4))))
    htone = np.exp(hl.smooth(np.log(htone), f, it=3, lam=0.5))
else:
    htone = np.tile(hl.srgb_to_lin(hair_ref)[None], (len(v), 1))
print('skin tone: seen', int(sk_ok.sum()), 'mirrored', int(m_ok.sum()), 'carried over the surface', int((~tk).sum()))

# atlas layout of the template's two uv islands (head; neck) inside the head rectangle
uvc = T['uv'].astype(float); neck_t = T['neck_tri']
tex = np.zeros_like(uvc)
a = uvc[~neck_t].reshape(-1, 2); lo_, hi2 = a.min(0), a.max(0)
k = min((HW - 16) / (hi2[1] - lo_[1]), (HEAD_H - 16) / (hi2[0] - lo_[0]))
tex[~neck_t] = np.stack([8 + (uvc[~neck_t][..., 1] - lo_[1]) * k, 8 + (hi2[0] - uvc[~neck_t][..., 0]) * k], -1)
a = uvc[neck_t].reshape(-1, 2); lo2, hi3 = a.min(0), a.max(0)
k2 = min((HW - FRONT_W - 16) / (hi3[0] - lo2[0]), (HH - HEAD_H - 16) / (hi3[1] - lo2[1]))
tex[neck_t] = np.stack([FRONT_W + 8 + (uvc[neck_t][..., 0] - lo2[0]) * k2, HEAD_H + 8 + (uvc[neck_t][..., 1] - lo2[1]) * k2], -1)
print('atlas: head island', round(k), 'px per uv unit, neck', round(k2))
# rasterise: one vertex per triangle corner (the islands have seams)
cid = np.arange(f.size).reshape(-1, 3); fi = f.ravel()
# hair tile coordinates: around the head's axis x height, in template space, so strands run down
ang = np.arctan2(v0[:, 0], v0[:, 1]); hu = ang / (2 * np.pi) * 4.0; hv_ = v0[:, 2] * 2.4
att = np.concatenate([v, v[mir], n, n[mir], h[:, None], np.log(tone), prior[:, None], v0[:, 2:3], np.cos(ang)[:, None], np.sin(ang)[:, None], np.log(htone), (inner | cap).astype(float)[:, None]], 1)[fi].astype(np.float32)
xy = tex.reshape(-1, 2).copy()                             # layout coordinates are image pixels: x right, y down
r_ = raster(xy, cid, att, (HH, HW)); img, cov = r_[0], r_[1]
P_, PM, N_, NM = img[..., 0:3], img[..., 3:6], img[..., 6:9], img[..., 9:12]
hh = img[..., 12]; tn = np.exp(img[..., 13:16]); z0 = img[..., 17]; ca, sa = img[..., 18], img[..., 19]
m = cov
def shot(Pt, Nt):
    nn_ = Nt[m] / (np.linalg.norm(Nt[m], axis=1, keepdims=True) + 1e-9)
    qx, qy, w = visibility(Pt[m].astype(float), nn_.astype(float), zimg, S)
    w = w * (sample(fg, qx, qy) > 0.5)
    return sample(lin, qx, qy), w, qx, qy
D, wD, qx, qy = shot(P_, N_); Mi, wM, _, _ = shot(PM, NM)
# under the jaw the camera sees collar and shadow as often as skin: take the photo there only where it is skin
below = np.clip((-0.42 - z0[m]) / 0.06, 0, 1) * (img[..., 23][m] < 0.05)
wD = wD * (1 - below * (skin_score(hl.lin_to_srgb(D)) < 0.4)); wM = wM * (1 - below * (skin_score(hl.lin_to_srgb(Mi)) < 0.4))
# a sample must be of the same kind as the surface it lands on (skin must not take hair, nor hair skin)
kindM = owner_from_photo(*[q for q in shot(PM, NM)[2:]])
hm = hh[m]
kindD = owner_from_photo(qx, qy); pr_ = img[..., 16][m]
strict = (hm < 0.15) & (pr_ < 0.05) & (z0[m] < 0.15) & (img[..., 23][m] < 0.05)        # skin well away from any hairline: ears, jaw, neck
wD = wD * np.where(strict & (kindD == 1), 0.0, 1.0)
wD = wD * (1 - below * ~(kindD == 0)); wM = wM * (1 - below * ~(kindM == 0))
wM = wM * np.where(np.isnan(kindM) | (img[..., 23][m] > 0.05), 1.0, 1 - np.abs(kindM - (hm > 0.5)))
# level the mirrored photo to the broad tone it sits in (skin only), so the two halves meet
Mlo = sample(skin_lo, *shot(PM, NM)[2:]); gM = np.clip((tn[m] @ LUM) / np.maximum(Mlo @ LUM, 1e-3), 0.6, 1.6)
Mi = Mi * np.where(hm < 0.5, 0.5 + 0.5 * gM, 1.0)[:, None]
th = np.arctan2(sa[m], ca[m])
tl = hl.srgb_to_lin(tile); tu = ((th / (2 * np.pi) * 4.0) % 1.0) * (tile.shape[1] - 1); tv_ = ((z0[m] * 2.4) % 1.0) * (tile.shape[0] - 1)
hair_c = sample(tl.astype(np.float32), tu, tv_)
hair_c = hair_c / np.maximum(tl.reshape(-1, 3).mean(0) @ LUM, 1e-3) * (np.exp(img[..., 20:23])[m] @ LUM)[:, None] * float(os.environ.get('HAIR_SHADE', '0.9'))
base = np.where((hm > 0.5)[:, None], hair_c, tn[m])
sm = lambda w_: w_ * w_ * (3 - 2 * w_)
a_ = sm(np.clip(wD, 0, 1)) ** 0.75; b_ = (1 - a_) * sm(np.clip(wM, 0, 1))
out = a_[:, None] * D + b_[:, None] * Mi + (1 - a_ - b_)[:, None] * base
texl = np.zeros((AH, AW, 3), np.float32); texl[:HH, :HW][m] = out
used = np.zeros((AH, AW), bool); used[:HH, :HW] = m
rest_rect = [HW, 0, AW, AH]                                 # what is left for the clothes: image pixels, y down
if hair is not None:
    # the sheet's own strip of the atlas: angle across, root to tip down
    HX0, HY0, HX1, HY1 = HW + 6, 6, AW - 6, 300
    NRh, NCh = hair['shape']
    gu = HX0 + (HX1 - HX0) * (np.arange(NCh) / (NCh - 1)); gvv = HY0 + (HY1 - HY0) * (np.arange(NRh) / (NRh - 1))
    hxy = np.stack(np.meshgrid(gu, gvv), -1).reshape(-1, 2)
    hmirror = np.arange(NRh * NCh).reshape(NRh, NCh)[:, ::-1].ravel()
    x2, y2, z2, zimg, S = seen(v, n)
    hpx, hpy, hwd = visibility(hair['v'], hair['n'], zimg, S)
    kind_h = owner_from_photo(hpx, hpy); hseen = (hwd > 0.6) & (kind_h == 1)
    usedv = np.zeros(len(hair['v']), bool); usedv[np.unique(hair['f'])] = True
    ht_s = sample(hair_lo, hpx, hpy); hk_ = hseen & usedv; hk2_ = ~hk_ & hk_[hmirror] & usedv
    ht = np.where(hk_[:, None], ht_s, ht_s[hmirror])
    if (hk_ | hk2_).sum() > 5:
        ht = np.exp(hl.harmonic(len(ht), hair['f'], hk_ | hk2_ | ~usedv, np.log(np.maximum(np.where((hk_ | hk2_)[:, None], ht, np.median(ht[hk_ | hk2_], 0)), 1e-4))))
        ht = np.exp(hl.smooth(np.log(ht), hair['f'], it=2))
    else:
        ht = np.tile(hl.srgb_to_lin(hair_ref)[None], (len(ht), 1))
    hatt = np.concatenate([hair['v'], hair['v'][hmirror], hair['n'], hair['n'][hmirror], hair['par'], np.log(ht)], 1).astype(np.float32)
    r_ = raster(hxy, hair['f'], hatt, (AH, AW)); hi_img, hm_ = r_[0], r_[1]
    def hshot(Pt, Nt):
        nn_ = Nt[hm_] / (np.linalg.norm(Nt[hm_], axis=1, keepdims=True) + 1e-9)
        qx_, qy_, w_ = visibility(Pt[hm_].astype(float), nn_.astype(float), zimg, S)
        return sample(lin, qx_, qy_), w_ * (owner_from_photo(qx_, qy_) == 1)
    Dh, wDh = hshot(hi_img[..., 0:3], hi_img[..., 6:9]); Mh_, wMh = hshot(hi_img[..., 3:6], hi_img[..., 9:12])
    tl_ = hl.srgb_to_lin(tile); pth, pz = hi_img[..., 12][hm_], hi_img[..., 13][hm_]
    tile_c = sample(tl_.astype(np.float32), ((pth / (2 * np.pi) * 5.0) % 1.0) * (tile.shape[1] - 1), ((pz * 1.6) % 1.0) * (tile.shape[0] - 1))
    tile_c = tile_c / np.maximum(tl_.reshape(-1, 3).mean(0) @ LUM, 1e-3) * (np.exp(hi_img[..., 14:17])[hm_] @ LUM)[:, None] * float(os.environ.get('HAIR_SHADE', '0.9'))
    ah = sm(np.clip(wDh, 0, 1)); bh = (1 - ah) * sm(np.clip(wMh, 0, 1))
    texl[hm_] = ah[:, None] * Dh + bh[:, None] * Mh_ + (1 - ah - bh)[:, None] * tile_c
    used |= hm_
    hair['uv'] = np.stack([hxy[:, 0] / AW, (AH - hxy[:, 1]) / AH], 1)[hair['f']]
    rest_rect = [HW, HY1 + 6, AW, AH]
    print('hair sheet texture: photo', round(float(ah.mean()), 3), 'mirror', round(float(bh.mean()), 3))
tex8 = hl.lin_to_srgb(texl)
# grow colours past the island edges so filtering does not pull in black
miss = ~used
for _ in range(10):
    if not miss.any(): break
    acc = np.zeros_like(tex8); cnt = np.zeros(miss.shape, np.float32)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        okn = np.roll(~miss, (dy, dx), (0, 1)); acc += np.roll(tex8, (dy, dx), (0, 1)) * okn[..., None]; cnt += okn
    fill = miss & (cnt > 0); tex8[fill] = acc[fill] / cnt[fill, None]; miss &= ~fill
alpha = (~miss).astype(np.uint8) * 255                      # the islands and their margin; the rest of the rectangle is free
cv2.imwrite(dst.replace('.npz', '.png'), np.dstack([(np.clip(tex8, 0, 1) * 255).astype(np.uint8)[:, :, ::-1], alpha]))
cover = np.zeros((HH, HW, 3), np.float32); cover[m] = np.stack([a_, b_, hm], 1)
cv2.imwrite(dst.replace('.npz', '-cover.png'), (cover * 255).astype(np.uint8)[:, :, ::-1])
print('texture: photo', round(float(a_.mean()), 3), 'mirror', round(float(b_.mean()), 3), 'carried', round(float((1 - a_ - b_).mean()), 3), 'of the head surface')

uv_atlas = np.stack([tex[..., 0] / AW, (AH - tex[..., 1]) / AH], -1)
# the flare at the foot of the neck sits inside the clothes: leave it out
ft = ~(v0[f][:, :, 2].max(1) < float(os.environ.get('NECK_TRIM_Z', '-0.61')))
v = v + pull[:, None] * n; n = hl.vertex_normals(v, f)
extra = {} if hair is None else dict(hair_v=hair['v'].astype(np.float32), hair_f=hair['f'].astype(np.int32), hair_uv=hair['uv'].astype(np.float32), hair_n=hair['n'].astype(np.float32))
np.savez_compressed(dst, rest_rect=np.array(rest_rect), **extra, front_rect=np.array([0, HEAD_H, FRONT_W, HH]), v=v.astype(np.float32), f=f[ft].astype(np.int32), uv=uv_atlas[ft].astype(np.float32), n=n.astype(np.float32),
                    keep=keep, owner=h.astype(np.float32), seen=wd.astype(np.float32), rect=np.array([AW, AH, AW, AH]))
