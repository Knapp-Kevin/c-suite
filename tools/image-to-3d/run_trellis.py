"""Generate a raw bust mesh for each executive from the canonical portrait with TRELLIS (MIT).

Runs locally on the GPU. Output per officer: out/<id>.npz holding vertices, faces and
per-vertex colours. Colours come from the decoded Gaussians by nearest neighbour, so no
compiled rasteriser is needed.
"""
import os, sys, time
os.environ.setdefault('ATTN_BACKEND', 'xformers')
os.environ.setdefault('SPARSE_ATTN_BACKEND', 'xformers')
os.environ.setdefault('SPARSE_BACKEND', 'spconv')
os.environ.setdefault('SPCONV_ALGO', 'native')
import torch
import xformers.ops as xops
from xformers.ops import fmha

# FlashAttention-3 kernels in this xformers build fail on sm_120; force the CUTLASS kernels.
_mea = xops.memory_efficient_attention
def _mea_cutlass(q, k, v, attn_bias=None, *a, **kw):
    kw.setdefault('op', (fmha.cutlass.FwOp, fmha.cutlass.BwOp))
    return _mea(q, k, v, attn_bias, *a, **kw)
xops.memory_efficient_attention = _mea_cutlass

import types
# FlexiCubes imports one kaolin debug helper; a no-op stand-in avoids installing kaolin.
_k=types.ModuleType('kaolin');_ku=types.ModuleType('kaolin.utils');_kt=types.ModuleType('kaolin.utils.testing')
_kt.check_tensor=lambda *a,**k:True
sys.modules.update({'kaolin':_k,'kaolin.utils':_ku,'kaolin.utils.testing':_kt})
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'TRELLIS'))
from PIL import Image
import numpy as np
from trellis.pipelines import TrellisImageTo3DPipeline

PORTRAITS = sys.argv[1]
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
ids = sys.argv[2:] or ['alex', 'marcus', 'priya', 'elena', 'nadia', 'adrian', 'morgan', 'daniel', 'samira']
seeds = [int(s) for s in os.environ.get('SEEDS', '1').split(',')]

pipe = TrellisImageTo3DPipeline.from_pretrained('microsoft/TRELLIS-image-large')
pipe.cuda()
for oid in ids:
    img = Image.open(os.path.join(PORTRAITS, oid + '.png')).convert('RGBA')
    for seed in seeds:
        t = time.time()
        out = pipe.run(img, seed=seed, formats=['mesh', 'gaussian'])
        mesh, gs = out['mesh'][0], out['gaussian'][0]
        v = mesh.vertices.float()
        xyz = gs.get_xyz.float()
        col = (0.5 + 0.28209479177387814 * gs._features_dc.reshape(xyz.shape[0], -1)[:, :3].float()).clamp(0, 1)
        op = gs.get_opacity.float().reshape(-1)
        keep = op > 0.2
        xyz, col, op = xyz[keep], col[keep], op[keep]
        # nearest Gaussians (k=4, inverse-distance weighted) for each vertex, on the CPU
        from scipy.spatial import cKDTree
        xyz_n, col_n, v_n, op_n = xyz.cpu().numpy(), col.cpu().numpy(), v.cpu().numpy(), op.cpu().numpy()
        dk, ik = cKDTree(xyz_n).query(v_n, k=8)
        w = op_n[ik] * np.exp(-(dk / (dk[:, :1] + 2e-3)) ** 2); w /= w.sum(1, keepdims=True)
        vc = torch.from_numpy((col_n[ik] * w[..., None]).sum(1))
        print(oid, 'gaussians', xyz_n.shape[0], flush=True)
        path = os.path.join(OUT, f'{oid}-s{seed}.npz')
        np.savez_compressed(path, vertices=v.cpu().numpy(), faces=mesh.faces.cpu().numpy().astype(np.int32),
                            colors=vc.cpu().numpy(), preprocessed=np.asarray(pipe.preprocess_image(img)))
        print(oid, seed, 'verts', v.shape[0], 'faces', mesh.faces.shape[0], f'{time.time()-t:.1f}s', flush=True)
