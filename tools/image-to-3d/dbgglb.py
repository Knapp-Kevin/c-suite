"""dbgglb.py <glb> <out.png> [yaw_deg]: software render of a bust GLB; prints what the near-black visible faces are."""
import sys, trimesh, numpy as np
from PIL import Image
s = trimesh.load(sys.argv[1], force='mesh', process=False)
tex = np.asarray(s.visual.material.baseColorTexture.convert('RGB')).astype(np.float32)
uv = s.visual.uv; F = s.faces; V = np.array(s.vertices); H, W = tex.shape[:2]
a = np.radians(float(sys.argv[3]) if len(sys.argv) > 3 else 0); R = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]])
P = V @ R.T; S = 900; sc = S / 1.1
X = (P[:, 0] + 0.55) * sc; Y = (0.55 - P[:, 1]) * sc; Z = P[:, 2]
zb = np.full((S, S), -9.0); fid = np.full((S, S), -1); img = np.full((S, S, 3), 140, np.float32)
for i, t in enumerate(F):
    x, y, z = X[t], Y[t], Z[t]
    x0, x1 = int(max(np.floor(x.min()), 0)), int(min(np.ceil(x.max()), S - 1)); y0, y1 = int(max(np.floor(y.min()), 0)), int(min(np.ceil(y.max()), S - 1))
    if x1 < x0 or y1 < y0: continue
    gy, gx = np.mgrid[y0:y1 + 1, x0:x1 + 1] + 0.5
    den = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
    if abs(den) < 1e-12: continue
    w0 = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / den
    w1 = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / den; w2 = 1 - w0 - w1
    zz = w0 * z[0] + w1 * z[1] + w2 * z[2]
    m = (w0 >= 0) & (w1 >= 0) & (w2 >= 0) & (zz > zb[y0:y1 + 1, x0:x1 + 1])
    if not m.any(): continue
    u = w0 * uv[t[0]] [0] + w1 * uv[t[1]][0] + w2 * uv[t[2]][0]; v = w0 * uv[t[0]][1] + w1 * uv[t[1]][1] + w2 * uv[t[2]][1]
    col = tex[np.clip(((1 - v) * H).astype(int), 0, H - 1), np.clip((u * W).astype(int), 0, W - 1)]
    sub = img[y0:y1 + 1, x0:x1 + 1]; sub[m] = col[m]
    zb[y0:y1 + 1, x0:x1 + 1][m] = zz[m]; fid[y0:y1 + 1, x0:x1 + 1][m] = i
Image.fromarray(img.astype(np.uint8)).save(sys.argv[2])
dark = (img.max(2) < 10) & (fid >= 0)
ids, cnt = np.unique(fid[dark], return_counts=True)
mm = trimesh.Trimesh(V, F, process=False); mg = trimesh.Trimesh(V, F, process=False); mg.merge_vertices(merge_tex=True, merge_norm=True)
lab = trimesh.graph.connected_component_labels(mg.face_adjacency, node_count=len(F))
print('dark px', int(dark.sum()), 'comp sizes', np.bincount(lab))
for i, c in sorted(zip(ids, cnt), key=lambda q: -q[1])[:15]:
    print('face', i, 'px', c, 'comp', lab[i], 'cen', np.round(V[F[i]].mean(0), 3), 'uv', np.round(uv[F[i]].mean(0), 3), 'n', np.round(mm.face_normals[i], 2))
