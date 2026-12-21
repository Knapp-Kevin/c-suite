"""Build the anatomical head template from the MakeHuman base mesh (hm08, CC0).

  python head_template.py cut  <base.obj> <cut.npz>          head + neck, holes capped, labelled
  blender -b --python bl_template.py -- <cut.npz> <dec.npz> <triangles>
  python head_template.py bind <cut.npz> <dec.npz> <head_template.npz>

Frame of the result: Z up, the face looks along -Y (as the generator's meshes), unit = head height."""
import sys, numpy as np
from scipy.spatial import cKDTree

NECK_Y = 5.75          # cut below the collar line; whatever a collar hides is trimmed per bust
# MediaPipe face mesh contours used to register its canonical model to the template
MP_EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]
MP_EYE_L = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]
MP_LIPS_IN = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191]


def read_obj(path):
    V, VT, F, FT, G = [], [], [], [], []; g = None
    for ln in open(path):
        p = ln.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f':
            ix = [q.split('/') for q in p[1:]]
            F.append([int(q[0]) - 1 for q in ix]); FT.append([int(q[1]) - 1 for q in ix]); G.append(g)
    return np.array(V), np.array(VT), np.array(F), np.array(FT), np.array(G)


def loops_of(F):
    """Boundary loops of a triangle/quad soup, each as an ordered vertex list."""
    nxt = {}
    cnt = {}
    for f in F:
        for a, b in zip(f, np.roll(f, -1)):
            cnt[(a, b)] = cnt.get((a, b), 0) + 1
    for (a, b) in cnt:
        if (b, a) not in cnt: nxt[a] = b
    out = []
    while nxt:
        a = next(iter(nxt)); lp = []
        while a in nxt:
            lp.append(a); a = nxt.pop(a)
        out.append(lp)
    return out


def components(F, nv):
    par = np.arange(nv)
    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]; a = par[a]
        return a
    for f in F:
        r = find(f[0])
        for x in f[1:]: par[find(x)] = r
    return np.array([find(i) for i in range(nv)])


def cut(obj, dst):
    V, VT, F, FT, G = read_obj(obj)
    body = G == 'body'
    sel = body & (V[F][:, :, 1].min(1) > NECK_Y) & (np.abs(V[F][:, :, 0]).max(1) < 1.25)
    Fh, FTh = F[sel], FT[sel]
    # UV islands: the big one is the head; the mouth bag and the two ears are their own
    isl = components(FTh, len(VT))[FTh[:, 0]]
    ids, n = np.unique(isl, return_counts=True)
    info = []
    for i in ids[np.argsort(-n)]:
        m = isl == i; uvc = VT[FTh[m]].reshape(-1, 2).mean(0); pc = V[Fh[m]].reshape(-1, 3).mean(0)
        info.append((i, int(m.sum()), uvc.round(2), pc.round(2)))
        print('uv island', int(m.sum()), 'faces; uv centre', uvc.round(2), 'centre', pc.round(2))
    main = info[0][0]
    # the neck belongs to the torso's island; the mouth bag and the eye sockets are dropped and capped
    neck = [i for i, n_, uvc, pc in info[1:] if abs(pc[0]) < 0.1 and pc[1] < 6.4]
    keep = (isl == main) | np.isin(isl, neck)
    Fh, FTh, isl = Fh[keep], FTh[keep], isl[keep]
    hair = cKDTree(V[np.unique(F[G == 'helper-hair'])])
    # close the eye and mouth openings with a fan; the neck stays open
    lps = loops_of(Fh)
    Vn, VTn = list(V), list(VT); tris, ttris, lab_extra = [], [], {}
    feature = {}
    for lp in lps:
        c = V[lp].mean(0)
        print('  opening', len(lp), 'edges at', c.round(2))
        if c[1] < NECK_Y + 0.25: continue                                      # the neck
        name = 'mouth' if abs(c[0]) < 0.15 else ('eye_l' if c[0] > 0 else 'eye_r')
        feature[name] = np.array(lp)
    quads = Fh; tri = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]); ttri = np.concatenate([FTh[:, [0, 1, 2]], FTh[:, [0, 2, 3]]])
    # uv of a position vertex in the main island (for the caps)
    uv_of = {}
    for f, ft in zip(Fh, FTh):
        for a, b in zip(f, ft): uv_of.setdefault(a, b)
    cap = []
    for name, lp in feature.items():
        ci = len(Vn); Vn.append(V[lp].mean(0)); cti = len(VTn); VTn.append(VT[[uv_of[a] for a in lp]].mean(0))
        for a, b in zip(lp, np.roll(lp, -1)):
            tris.append([b, a, ci]); ttris.append([uv_of[b], uv_of[a], cti])
        cap.append((name, ci))
    tri = np.concatenate([tri, np.array(tris)]); ttri = np.concatenate([ttri, np.array(ttris)])
    Vn, VTn = np.array(Vn), np.array(VTn)
    used = np.unique(tri); re = np.full(len(Vn), -1); re[used] = np.arange(len(used))
    P = Vn[used]; T = re[tri]
    # labels: 0 skin, 1 scalp, 2 ear, 3 eye cap, 4 mouth cap
    lab = np.zeros(len(P), np.int8)
    lab[hair.query(P)[0] < float(HAIR_D)] = 1
    for name, ci in cap: lab[re[ci]] = 3 if name.startswith('eye') else 4
    feat = {k: re[v] for k, v in feature.items()}
    # to the bust frame: Z up, face along -Y, head height 1, origin at the head's centre
    Q = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
    top = Q[:, 2].max(); chin = Q[(np.abs(Q[:, 0]) < 0.1) & (Q[:, 1] < np.quantile(Q[:, 1], 0.3)), 2]
    # chin: lowest point of the face's front profile above the neck
    mainv = re[np.unique(Fh[isl == main])]
    chin_z = Q[mainv][(np.abs(Q[mainv, 0]) < 0.15) & (Q[mainv, 1] < -0.9), 2].min()
    hh = top - chin_z; print('head height (template units)', round(hh, 3), 'chin z', round(chin_z, 3))
    ctr = np.array([0, Q[:, 1].mean(), chin_z + hh / 2])
    Q = (Q - ctr) / hh
    uv = VTn[ttri]
    isl_t = np.concatenate([isl, isl, np.full(len(tris), main)]) != main          # triangles of the neck island
    np.savez(dst, neck_tri=isl_t, v=Q.astype(np.float32), f=T.astype(np.int32), uv=uv.astype(np.float32), label=lab,
             **{'loop_' + k: v for k, v in feat.items()})
    print('cut', len(Q), 'vertices', len(T), 'triangles; scalp', int((lab == 1).sum()), 'ear', int((lab == 2).sum()))


if __name__ == '__main__':
    if sys.argv[1] == 'cut': cut(sys.argv[2], sys.argv[3])


def bind(cut_npz, dec_npz, dst, canon='face/canonical_face_model.obj'):
    """Register MediaPipe's canonical face to the template; store each landmark as a point of the decimated surface."""
    from headlib import closest_on_mesh, umeyama, rbf_warp
    c = np.load(cut_npz); d = np.load(dec_npz)
    V, F = c['v'].astype(float), c['f']
    M = []
    for ln in open(canon):
        if ln.startswith('v '): M.append([float(x) for x in ln.split()[1:4]])
    M = np.array(M); M = np.stack([M[:, 0], -M[:, 2], M[:, 1]], 1)            # to Z up, face along -Y
    def ring_match(mp_ids, loop):
        """Pair a MediaPipe contour with a template opening by angle around their centres (frontal plane)."""
        a = M[mp_ids][:, [0, 2]]; b = V[loop][:, [0, 2]]
        na = (a - a.mean(0)) / (np.ptp(a, 0) + 1e-9); nb = (b - b.mean(0)) / (np.ptp(b, 0) + 1e-9)
        ta = np.arctan2(na[:, 1], na[:, 0]); tb = np.arctan2(nb[:, 1], nb[:, 0])
        j = np.abs(np.angle(np.exp(1j * (ta[:, None] - tb[None])))).argmin(1)
        return M[mp_ids], V[loop[j]]
    right_is_neg = M[33, 0] < 0
    pairs = [ring_match(MP_EYE_R, c['loop_eye_r'] if right_is_neg else c['loop_eye_l']),
             ring_match(MP_EYE_L, c['loop_eye_l'] if right_is_neg else c['loop_eye_r']),
             ring_match(MP_LIPS_IN, c['loop_mouth'])]
    mid = np.abs(V[:, 0]) < 0.02
    nose = V[mid][np.argmin(V[mid, 1])]; chin_c = V[mid & (V[:, 1] < -0.2) & (V[:, 2] < -0.3)]
    chin = chin_c[np.argmin(chin_c[:, 2] + chin_c[:, 1])]                  # lowest, most forward point of the jaw
    src = np.concatenate([p[0] for p in pairs] + [M[[4]], M[[152]]]); dstp = np.concatenate([p[1] for p in pairs] + [nose[None], chin[None]])
    s, R, t = umeyama(src, dstp)
    Ms = s * M @ R.T + t; srcs = s * src @ R.T + t
    print('canonical face -> template: scale', round(s, 4), 'anchor residual', round(float(np.linalg.norm(srcs - dstp, axis=1).mean()), 4))
    full, _ = rbf_warp(srcs, dstp - srcs, Ms, smooth=0.01)
    Mw = Ms + full
    _, _, q = closest_on_mesh(Mw, V, F)
    print('landmarks snapped to the template by (mean, max)', round(float(np.linalg.norm(q - Mw, axis=1).mean()), 4), round(float(np.linalg.norm(q - Mw, axis=1).max()), 4))
    v, f = d['v'].astype(float), d['f']
    v[np.abs(v[:, 0]) < 1e-4, 0] = 0
    tri, bw, q2 = closest_on_mesh(q, v, f)
    dm, mir = cKDTree(v).query(v * [-1, 1, 1]); print('mirror pairing error (max)', round(float(dm.max()), 4))
    # caps: decimated vertices nearest the cut mesh's cap centres
    lab = np.zeros(len(v), np.int8); capc = np.flatnonzero(c['label'] >= 3)
    lab[cKDTree(v).query(V[capc])[1]] = c['label'][capc]
    uv = d['uv']; neck = uv[:, :, 0].mean(1) < 0.6
    np.savez(dst, v=v.astype(np.float32), f=f.astype(np.int32), uv=uv.astype(np.float32), neck_tri=neck, mirror=mir.astype(np.int32),
             label=lab, lm_tri=tri.astype(np.int32), lm_bary=bw.astype(np.float32), lm_rest=q2.astype(np.float32))
    print('template', len(v), 'vertices', len(f), 'triangles; neck triangles', int(neck.sum()))
    import cv2
    S = 700; im = np.full((S, 2 * S, 3), 255, np.uint8)
    for k, ax in enumerate((0, 1)):
        for t_ in f: cv2.polylines(im, [np.stack([v[t_, ax] * 560 + S / 2 + k * S, S / 2 - v[t_, 2] * 560 - 30], 1).astype(np.int32)], True, (190, 190, 190), 1)
        for p_ in q2: cv2.circle(im, (int(p_[ax] * 560 + S / 2 + k * S), int(S / 2 - p_[2] * 560 - 30)), 2, (0, 0, 220), -1)
    cv2.imwrite(dst.replace('.npz', '-bind.png'), im)


if __name__ == '__main__' and sys.argv[1] == 'bind': bind(sys.argv[2], sys.argv[3], sys.argv[4])
