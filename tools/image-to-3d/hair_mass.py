"""Long hair as one sculpted, opaque sheet hung from the scalp (no alpha cards).

The generator gives long hair as a thick, lumpy shell that hugs the face like a hood.  Here only its
outer extent is kept, measured around the head's axis and re-meshed as a regular sheet: rooted under
the scalp at temple height, following the hair's outline down to its length, standing off the cheeks
and neck so there is real space behind it, and ending in tapered locks.  Coordinates are the head
template's (head height 1, Z up, the face along -Y); angle 0 is the back of the head."""
import numpy as np
from scipy import ndimage

NC, NR = 34, 12            # columns around the head, rows from root to tips
AXIS = np.array([0.0, 0.05])
Z_TOP = 0.24
FRONT = (150.0, 118.0)     # how far round towards the face the sheet comes (degrees from the back): at its root, and from the ears down


def polar(P):
    th = np.arctan2(P[:, 0] - AXIS[0], P[:, 1] - AXIS[1]); return th, np.hypot(P[:, 0] - AXIS[0], P[:, 1] - AXIS[1])


def build(hair_pts, head_pts, z_bot):
    """hair_pts, head_pts: (n, 3) in template coordinates. -> nodes (NR, NC+1, 3), valid (NR, NC+1), triangles, per-node (theta, z)."""
    zs = np.linspace(Z_TOP, z_bot, NR); ths = np.linspace(-np.pi, np.pi, NC + 1)
    th, rr = polar(hair_pts)
    col = np.clip(np.round((th + np.pi) / (2 * np.pi) * NC).astype(int), 0, NC)
    row = np.round((Z_TOP - hair_pts[:, 2]) / (Z_TOP - z_bot) * (NR - 1)).astype(int)
    ok = (row >= 0) & (row < NR) & (rr < 0.95)
    R = np.full((NR, NC + 1), np.nan); cnt = np.zeros((NR, NC + 1), int)
    key = row[ok] * (NC + 1) + col[ok]; o = np.argsort(key); ks, starts = np.unique(key[o], return_index=True)
    rs = rr[ok][o]
    for k_, a, b in zip(ks, starts, list(starts[1:]) + [len(o)]):
        cnt.flat[k_] = b - a
        if b - a >= 25: R.flat[k_] = np.quantile(rs[a:b], 0.85)
    R[:, 0] = R[:, NC] = np.nanmean(np.stack([R[:, 0], R[:, NC]]), 0) if np.isfinite(R[:, [0, NC]]).any() else np.nan
    valid = np.isfinite(R)
    valid = ndimage.binary_closing(np.pad(valid, ((0, 0), (2, 2)), mode='wrap'), np.ones((3, 3)))[:, 2:-2] | valid
    valid = ndimage.binary_opening(valid, np.ones((1, 2))) | (valid & np.roll(valid, 1, 0))
    # the head's own radius at each node (the widest of the head near that direction and height)
    hth, hr = polar(head_pts); Rh = np.full((NR, NC + 1), np.nan)
    for i, z in enumerate(zs):
        near_z = np.abs(head_pts[:, 2] - z) < 0.07
        for j, a in enumerate(ths):
            mk = near_z & (np.abs(np.angle(np.exp(1j * (hth - a)))) < 0.22)
            if mk.any(): Rh[i, j] = np.quantile(hr[mk], 0.8)
    for i in range(1, NR):                                  # below the neck's foot: carry the last radius down
        Rh[i] = np.where(np.isfinite(Rh[i]), Rh[i], Rh[i - 1])
    Rh = np.where(np.isfinite(Rh), Rh, np.nanmedian(Rh))
    # fill and smooth the outline (wrapping round the head), then keep it clear of the head
    W = valid & np.isfinite(R); Rf = np.where(W, R, 0.0)
    for _ in range(3):
        num = ndimage.uniform_filter(np.pad(Rf * W, ((1, 1), (1, 1)), mode='edge'), 3)[1:-1, 1:-1]
        den = ndimage.uniform_filter(np.pad(W.astype(float), ((1, 1), (1, 1)), mode='edge'), 3)[1:-1, 1:-1]
        sm = np.where(den > 1e-6, num / np.maximum(den, 1e-6), np.nanmedian(R))
        Rf = np.where(W, 0.5 * Rf + 0.5 * sm, sm); W = valid
    gap = 0.02 + 0.035 * np.clip((0.0 - zs) / 0.12, 0, 1)[:, None] * np.ones((1, NC + 1))
    Rf = np.maximum(Rf, Rh + gap)
    Rf = np.minimum(Rf, Rh + 0.30)                          # a stray lump is not a hairstyle
    # rooted under the scalp, leaving it gradually
    Rf[0] = Rh[0] - 0.02; Rf[1] = Rh[1] + 0.004
    for i_, w_ in ((2, 0.35), (3, 0.7)): Rf[i_] = (1 - w_) * (Rh[i_] + 0.012) + w_ * Rf[i_]
    # the face stays clear: the sheet stops short of the cheeks
    lim = np.radians(np.interp(zs, [-0.05, Z_TOP], [FRONT[1], FRONT[0]]))
    valid &= np.abs(ths)[None] <= lim[:, None]
    valid[0] = valid[1]; valid[1] = valid[1] & valid[2]; valid[0] = valid[1]
    Z = np.repeat(zs[:, None], NC + 1, 1)
    # tapered locks: the tips alternate in length and turn in a little
    last = np.where(valid.any(0), NR - 1 - np.argmax(valid[::-1], 0), -1)
    for j in range(NC + 1):
        i = last[j]
        if i < 2: continue
        odd = j % 2 == 1
        Z[i, j] += (0.035 if odd else -0.02); Rf[i, j] -= 0.02 if odd else 0.0
    nodes = np.stack([AXIS[0] + Rf * np.sin(ths)[None], AXIS[1] + Rf * np.cos(ths)[None], Z], -1)
    idx = np.arange(NR * (NC + 1)).reshape(NR, NC + 1); tris = []
    for i in range(NR - 1):
        for j in range(NC):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; v_ = [valid[a] for a in q]
            if all(v_): tris += [[idx[q[0]], idx[q[1]], idx[q[2]]], [idx[q[0]], idx[q[2]], idx[q[3]]]]
            elif sum(v_) == 3:
                tris.append([idx[a] for a, ok_ in zip(q, v_) if ok_])
    tris = np.array(tris, int).reshape(-1, 3)
    # face outward
    P = nodes.reshape(-1, 3); fn = np.cross(P[tris[:, 1]] - P[tris[:, 0]], P[tris[:, 2]] - P[tris[:, 0]])
    cen = P[tris].mean(1); rad = np.stack([cen[:, 0] - AXIS[0], cen[:, 1] - AXIS[1], 0 * cen[:, 0]], 1)
    flip = (fn * rad).sum(1) < 0; tris[flip] = tris[flip][:, ::-1]
    return nodes, valid, tris, np.stack([np.repeat(ths[None], NR, 0), Z], -1)
