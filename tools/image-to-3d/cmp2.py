# cmp2.py <dirA> <dirB> <out> <ids...> : rows alternate A/B, five angles
import sys
from PIL import Image
A, B, out, ids = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
angs = ['0', '35', '90', '-90', '180']
c = Image.new('RGB', (360 * 5, 300 * 2 * len(ids)))
for r, k in enumerate(ids):
    for j, d in enumerate((A, B)):
        for i, a in enumerate(angs):
            try: c.paste(Image.open(f'{d}/{k}-prev-{a}.png').crop((210, 0, 690, 400)).resize((360, 300), Image.LANCZOS), (i * 360, (2 * r + j) * 300))
            except FileNotFoundError: pass
c.save(out)
