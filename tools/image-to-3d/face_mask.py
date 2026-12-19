"""Texture the fitted MediaPipe face mesh from the portrait, in the canonical UV layout.
Surface the camera saw takes the photo directly; surface it could not see (far side of the
nose, far cheek) takes the photo of its mirror-image triangle, which the mesh's fixed, symmetric
topology gives exactly.  ->  <out>.png texture, <out>.npz (verts px, faces, uv, weights)."""
import sys, numpy as np, cv2

TS = 512


def load_canonical(path='face/canonical_face_model.obj'):
    V, VT, F, FT = [], [], [], []
    for l in open(path):
        t = l.split()
        if not t: continue
        if t[0] == 'v': V.append([float(x) for x in t[1:4]])
        elif t[0] == 'vt': VT.append([float(x) for x in t[1:3]])
        elif t[0] == 'f':
            F.append([int(c.split('/')[0]) - 1 for c in t[1:4]]); FT.append([int(c.split('/')[1]) - 1 for c in t[1:4]])
    V, VT, F, FT = np.array(V), np.array(VT), np.array(F), np.array(FT)
    uv = np.zeros((len(V), 2)); uv[F.ravel()] = VT[FT.ravel()]       # one uv per vertex in this model
    assert np.abs(uv[F] - VT[FT]).max() < 1e-9
    from scipy.spatial import cKDTree
    dm, mir = cKDTree(V).query(V * [-1, 1, 1])
    assert dm.max() < 0.05 * np.ptp(V[:, 0]), dm.max()
    return V, uv, F, mir


def raster(xy, tris, attrs, size, z=None):
    """Rasterise triangles into a (size, size) image interpolating per-vertex attrs; optional z-test (smaller wins)."""
    Hh, Ww = size
    out = np.zeros((Hh, Ww, attrs.shape[1]), np.float32); cov = np.zeros((Hh, Ww), bool); zb = np.full((Hh, Ww), np.inf, np.float32)
    for t in tris:
        p = xy[t]; x0, y0 = np.floor(p.min(0)).astype(int); x1, y1 = np.ceil(p.max(0)).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, Ww - 1), min(y1, Hh - 1)
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        d = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
        if abs(d) < 1e-9: continue
        a = ((p[1, 1] - p[2, 1]) * (gx - p[2, 0]) + (p[2, 0] - p[1, 0]) * (gy - p[2, 1])) / d
        b = ((p[2, 1] - p[0, 1]) * (gx - p[2, 0]) + (p[0, 0] - p[2, 0]) * (gy - p[2, 1])) / d
        c = 1 - a - b
        m = (a >= -1e-4) & (b >= -1e-4) & (c >= -1e-4)
        if z is not None:
            zz = a * z[t[0]] + b * z[t[1]] + c * z[t[2]]
            m &= zz < zb[y0:y1 + 1, x0:x1 + 1]
            zb[y0:y1 + 1, x0:x1 + 1][m] = zz[m]
        val = a[..., None] * attrs[t[0]] + b[..., None] * attrs[t[1]] + c[..., None] * attrs[t[2]]
        out[y0:y1 + 1, x0:x1 + 1][m] = val[m]; cov[y0:y1 + 1, x0:x1 + 1] |= m
    return out, cov, zb


def vnormals(P, F):
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); vn = np.zeros_like(P)
    for k in range(3): np.add.at(vn, F[:, k], fn)
    return vn / (np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12)


def build(photo_bgr, P, gain=None):
    """P: (468+, 3) landmarks in photo pixels (z away from camera). Returns texture (BGR uint8), weights, canonical data."""
    V, uv, F, mir = load_canonical(); P = P[:468].astype(np.float64)
    vn = vnormals(P, F)
    if np.median(vn[:, 2]) > 0: vn = -vn                      # outward = towards the camera (-z) for most of the face
    Hp, Wp = photo_bgr.shape[:2]
    _, _, zb = raster(P[:, :2], F, np.zeros((len(P), 1), np.float32), (Hp, Wp), z=P[:, 2])
    pi = np.clip(np.round(P[:, :2]).astype(int), 0, [Wp - 1, Hp - 1])
    fw = np.ptp(P[:, 0])
    zmin = cv2.erode(zb, np.ones((5, 5)))[pi[:, 1], pi[:, 0]]
    occl = np.clip((P[:, 2] - zmin) / (0.03 * fw) - 1.0, 0, 1)   # behind another part of the face
    w = np.clip((-vn[:, 2] - 0.25) / 0.35, 0, 1) * (1 - occl)
    tuv = np.stack([uv[:, 0] * TS, (1 - uv[:, 1]) * TS], 1)
    A = np.concatenate([P[:, :2], w[:, None], P[mir, :2], w[mir][:, None]], 1).astype(np.float32)
    R, cov, _ = raster(tuv, F, A, (TS, TS))
    src = photo_bgr.astype(np.float32)
    if gain is not None: src = np.clip(src * gain[..., None], 0, 255)
    D = cv2.remap(src, R[..., 0], R[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    M = cv2.remap(cv2.GaussianBlur(src, (0, 0), 1.2), R[..., 3], R[..., 4], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    wd = cv2.GaussianBlur(R[..., 2], (0, 0), 3); wm = cv2.GaussianBlur(R[..., 5], (0, 0), 3)
    # match the mirrored copy's low-frequency tone to the direct photo where both exist
    ov = (np.minimum(wd, wm) * cov)[..., None]; sg = 0.05 * TS
    num = cv2.GaussianBlur(D * ov, (0, 0), sg); den = cv2.GaussianBlur(M * ov, (0, 0), sg); cnt = cv2.GaussianBlur(ov[..., 0], (0, 0), sg)
    g = np.where(cnt[..., None] > 0.02, np.clip(num / np.maximum(den, 1e-3), 0.75, 1.3), 1.0)
    M = M * (1 + 0.5 * (g - 1))
    wd = np.clip(np.nan_to_num(wd), 0, 1); wm = np.clip(np.nan_to_num(wm), 0, 1)
    a = wd ** 1.5; b = (1 - a) * wm
    T = (a[..., None] * D + b[..., None] * M + 0.02 * D) / (a + b + 0.02)[..., None]
    T = np.clip(T, 0, 255).astype(np.uint8)
    # grow colours past the layout edge so filtering does not pull in black
    inv = (~cov).astype(np.uint8)
    T = cv2.inpaint(T, cv2.dilate(inv, np.ones((3, 3))), 4, cv2.INPAINT_TELEA) if inv.any() else T
    return T, w, (V, uv, F, mir), vn


def preview(T, P, F, uv, angles=(-50, -25, 0, 25, 50), S=360):
    tiles = []; c0 = P.mean(0); sc = S * 0.8 / np.ptp(P[:, 1])
    tf = T[..., ::-1].astype(np.float32) if False else T.astype(np.float32)
    for ang in angles:
        a = np.radians(ang); Q = P - c0
        x = np.cos(a) * Q[:, 0] + np.sin(a) * Q[:, 2]; z = -np.sin(a) * Q[:, 0] + np.cos(a) * Q[:, 2]
        xy = np.stack([S / 2 + sc * x, S / 2 + sc * Q[:, 1]], 1)
        R, cov, _ = raster(xy, F, np.stack([uv[:, 0] * TS, (1 - uv[:, 1]) * TS], 1).astype(np.float32), (S, S), z=z)
        im = cv2.remap(tf, R[..., 0], R[..., 1], cv2.INTER_LINEAR); im[~cov] = 128
        tiles.append(im)
    return np.concatenate(tiles, 1).astype(np.uint8)


if __name__ == '__main__':
    photo = cv2.imread(sys.argv[1]); P = np.load(sys.argv[2])['lm']
    T, w, (V, uv, F, mir), vn = build(photo, P)
    cv2.imwrite(sys.argv[3] + '-tex.png', T)
    cv2.imwrite(sys.argv[3] + '-views.png', preview(T, P[:468].astype(np.float64), F, uv))
    print('face texture', T.shape, 'direct weight mean', round(float(w.mean()), 2))
