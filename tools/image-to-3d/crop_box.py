"""Recover the crop TRELLIS used for each portrait (same steps as preprocess_image)."""
import json, sys, numpy as np, rembg
from PIL import Image
sess = rembg.new_session('u2net'); out = {}
for oid in ['alex', 'marcus', 'priya', 'elena', 'nadia', 'adrian', 'morgan', 'daniel', 'samira']:
    im = Image.open(f'{sys.argv[1]}/{oid}.png').convert('RGB')
    sc = min(1, 1024 / max(im.size))
    if sc < 1: im = im.resize((int(im.width * sc), int(im.height * sc)), Image.Resampling.LANCZOS)
    a = np.array(rembg.remove(im, session=sess))[:, :, 3]
    bb = np.argwhere(a > 0.8 * 255)
    x0, y0, x1, y1 = bb[:, 1].min(), bb[:, 0].min(), bb[:, 1].max(), bb[:, 0].max()
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; size = int(max(x1 - x0, y1 - y0) * 1.2)
    box = [cx - size // 2, cy - size // 2, cx + size // 2, cy + size // 2]
    out[oid] = {'box': [float(b) for b in box], 'resized': list(im.size)}
    print(oid, out[oid], flush=True)
json.dump(out, open('crop_boxes.json', 'w'), indent=1)
