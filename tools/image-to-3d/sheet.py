"""sheet.py <dir> <out.png> <ids...>: head crops of every preview angle, one row per bust."""
import sys
from PIL import Image
d, out, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
A = ['0', '35', '90', '-90', '180']; c = Image.new('RGB', (360 * len(A), 300 * len(ids)))
for r, k in enumerate(ids):
    for i, a in enumerate(A):
        try: c.paste(Image.open(f'{d}/{k}-prev-{a}.png').crop((210, 0, 690, 400)).resize((360, 300), Image.LANCZOS), (i * 360, r * 300))
        except FileNotFoundError: pass
c.save(out)
