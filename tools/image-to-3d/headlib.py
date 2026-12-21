"""Geometry helpers for the fitted head: closest points, similarity and smooth warps, graph solves."""
import numpy as np
from scipy.spatial import cKDTree
from scipy import sparse
from scipy.sparse.linalg import spsolve


def vertex_normals(v, f):
    n = np.zeros_like(v); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def closest_on_triangles(p, a, b, c):
    """Closest point of each p to its triangle (a, b, c); returns barycentric weights (n, 3). Ericson's method, vectorised."""
    ab, ac, ap = b - a, c - a, p - a
    d1, d2 = (ab * ap).sum(-1), (ac * ap).sum(-1)
    bp = p - b; d3, d4 = (ab * bp).sum(-1), (ac * bp).sum(-1)
    cp = p - c; d5, d6 = (ab * cp).sum(-1), (ac * cp).sum(-1)
    va, vb, vc = d3 * d6 - d5 * d4, d5 * d2 - d1 * d6, d1 * d4 - d3 * d2
    den = np.where(np.abs(va + vb + vc) < 1e-20, 1e-20, va + vb + vc)
    w = np.stack([va, vb, vc], -1) / den[..., None]                      # interior
    def setw(mask, val): w[mask] = val[mask]
    e = lambda x, y: x / np.where(np.abs(y) < 1e-20, 1e-20, y)
    t = np.clip(e(d1, d1 - d3), 0, 1); m = (vc <= 0) & (d1 >= 0) & (d3 <= 0); setw(m, np.stack([1 - t, t, 0 * t], -1))
    t = np.clip(e(d2, d2 - d6), 0, 1); m = (vb <= 0) & (d2 >= 0) & (d6 <= 0); setw(m, np.stack([1 - t, 0 * t, t], -1))
    t = np.clip(e(d4 - d3, (d4 - d3) + (d5 - d6)), 0, 1); m = (va <= 0) & (d4 - d3 >= 0) & (d5 - d6 >= 0); setw(m, np.stack([0 * t, 1 - t, t], -1))
    z, o = np.zeros_like(d1), np.ones_like(d1)
    setw((d1 <= 0) & (d2 <= 0), np.stack([o, z, z], -1))
    setw((d3 >= 0) & (d4 <= d3), np.stack([z, o, z], -1))
    setw((d6 >= 0) & (d5 <= d6), np.stack([z, z, o], -1))
    return w


def closest_on_mesh(p, v, f, k=16):
    """For each point: (triangle index, barycentric weights, closest point)."""
    cen = v[f].mean(1); _, ix = cKDTree(cen).query(p, k=min(k, len(f)))
    best = np.full(len(p), np.inf); bt = np.zeros(len(p), int); bw = np.zeros((len(p), 3)); bq = np.zeros((len(p), 3))
    for j in range(ix.shape[1]):
        t = ix[:, j]; a, b, c = v[f[t, 0]], v[f[t, 1]], v[f[t, 2]]
        w = closest_on_triangles(p, a, b, c); q = w[:, :1] * a + w[:, 1:2] * b + w[:, 2:] * c
        dd = np.linalg.norm(p - q, axis=1); m = dd < best
        best[m] = dd[m]; bt[m] = t[m]; bw[m] = w[m]; bq[m] = q[m]
    return bt, bw, bq


def umeyama(src, dst, w=None):
    """Similarity (scale, R, t) taking src to dst: dst ~ s * src @ R.T + t."""
    w = np.ones(len(src)) if w is None else w; w = w / w.sum()
    ms, md = (src * w[:, None]).sum(0), (dst * w[:, None]).sum(0)
    S, D = src - ms, dst - md
    C = (D * w[:, None]).T @ S
    U, sg, Vt = np.linalg.svd(C); E = np.eye(3)
    if np.linalg.det(U) * np.linalg.det(Vt) < 0: E[2, 2] = -1
    R = U @ E @ Vt; s = (sg * np.diag(E)).sum() / (w * (S ** 2).sum(1)).sum()
    return s, R, md - s * ms @ R.T


def rbf_warp(ctrl, disp, query, smooth=0.0):
    """Biharmonic (phi = r) displacement field through the control displacements, with an affine part.
    Returns (full displacement, affine-only displacement) at the query points."""
    # phi = r is conditionally negative definite: smoothing subtracts from the diagonal
    n = len(ctrl); K = np.linalg.norm(ctrl[:, None] - ctrl[None], axis=2) - smooth * np.eye(n)
    Pm = np.concatenate([np.ones((n, 1)), ctrl], 1)
    A = np.block([[K, Pm], [Pm.T, np.zeros((4, 4))]]); rhs = np.concatenate([disp, np.zeros((4, 3))])
    sol = np.linalg.solve(A, rhs)
    Kq = np.linalg.norm(query[:, None] - ctrl[None], axis=2); Pq = np.concatenate([np.ones((len(query), 1)), query], 1)
    aff = Pq @ sol[n:]
    return Kq @ sol[:n] + aff, aff


def graph_laplacian(nv, f):
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0)
    W = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (nv, nv)); W = (W + W.T).tocsr()
    return sparse.diags(np.asarray(W.sum(1)).ravel()) - W, W


def harmonic(nv, f, known, values, soft=None):
    """Fill values over the mesh: fixed where known, smooth (graph-harmonic) elsewhere. values: (nv, c)."""
    L, _ = graph_laplacian(nv, f); values = np.asarray(values, float)
    if values.ndim == 1: values = values[:, None]
    free = ~known
    if not free.any() or not known.any(): return values
    A = L[free][:, free] + 1e-9 * sparse.eye(int(free.sum())); B = -L[free][:, known] @ values[known]
    out = values.copy(); out[free] = np.asarray(spsolve(A.tocsc(), B)).reshape(int(free.sum()), -1)
    return out


def smooth(x, f, it=3, lam=0.5, mask=None):
    L, W = graph_laplacian(len(x), f); deg = np.asarray(W.sum(1)).ravel()[:, None]
    x = np.asarray(x, float).reshape(len(x), -1).copy()
    for _ in range(it):
        avg = (W @ x) / np.maximum(deg, 1)
        step = lam * (avg - x)
        if mask is not None: step *= mask[:, None]
        x += step
    return x


def srgb_to_lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin_to_srgb(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
