"""Offline seam helpers. Distances are fractions of the fitted face height."""
import numpy as np
from scipy.spatial import cKDTree


def blend_face(direct, mirror, a, b, covered):
    # Keep rejected samples out of both the result and the fill source.
    support = a + b
    valid = covered & (support > 0.05)
    if not valid.any():
        raise ValueError('face texture has no supported samples')
    result = (a[..., None] * direct + b[..., None] * mirror) / np.maximum(support[..., None], 1e-8)
    missing = covered & ~valid
    if missing.any():
        from scipy.ndimage import distance_transform_edt
        nearest = distance_transform_edt(~valid, return_distances=False, return_indices=True)
        result[missing] = result[tuple(nearest[:, missing])]
    return result


def face_plane(face, pairs):
    """Estimate bilateral plane from corresponding fitted landmarks, independent of hair."""
    i = np.flatnonzero(np.arange(len(face)) < pairs)
    delta = face[i] - face[pairs[i]]
    height = np.ptp(face[:, 2])
    if not np.isfinite(height) or height <= 0:
        return None
    wide = np.linalg.norm(delta, axis=1) > 0.25 * height
    if wide.sum() < 12:
        return None
    axis = np.linalg.svd(delta[wide], full_matrices=False)[2][0]
    mid = (face[i] + face[pairs[i]]) / 2
    offset = np.median(mid @ axis)
    reflected = face[i] - 2 * (face[i] @ axis - offset)[:, None] * axis
    residual = np.linalg.norm(reflected - face[pairs[i]], axis=1)
    if np.median(residual[wide]) > 0.08 * height:
        return None
    return axis, offset


def cheek_support(face, pairs, vertices, normals, observed, hidden, reach=0.065, debug=None):
    """Accept only nearby reflected skin with matching orientation near the fitted face."""
    plane = face_plane(face, pairs)
    out = np.zeros(len(vertices))
    if plane is None or not observed.any() or not hidden.any():
        return out
    axis, offset = plane
    height = np.ptp(face[:, 2])
    ids = np.flatnonzero(hidden)
    distance = cKDTree(face).query(vertices[ids])[0] / height
    # Fade toward the ear. Never extend the mask to the entire scalp.
    band = np.clip((0.22 - distance) / 0.10, 0, 1)
    target = vertices[ids]
    reflected = target - 2 * (target @ axis - offset)[:, None] * axis
    src = np.flatnonzero(observed)
    dist, ix = cKDTree(vertices[src]).query(reflected)
    mirrored = normals[ids] - 2 * (normals[ids] @ axis)[:, None] * axis
    agreement = (mirrored * normals[src[ix]]).sum(axis=1)
    if debug is not None:
        debug.update(ids=ids, band=band, dist=dist / height, agreement=agreement)
    out[ids] = band * np.clip((reach - dist / height) / (reach * 0.6), 0, 1) * np.clip((agreement - 0.4) / 0.35, 0, 1)
    return out


def rim_matches(distances, compatible, scale):
    valid = compatible & (distances < 0.08 * scale)
    return valid.argmax(axis=1), valid.any(axis=1)
