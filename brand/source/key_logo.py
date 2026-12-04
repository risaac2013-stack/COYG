# Turn the AI logo (cream/red/gold on charcoal) into transparent PNGs: full lockup and emblem only.
import sys
import numpy as np
from PIL import Image
src = Image.open(sys.argv[1]).convert('RGB'); a = np.asarray(src).astype(np.float32)
bg = np.median(np.concatenate([a[:20].reshape(-1, 3), a[-20:].reshape(-1, 3)]), axis=0)
d = np.sqrt(((a - bg) ** 2).sum(-1))
alpha = np.clip((d - 12) / 40, 0, 1)
# un-premultiply against the background so edges stay clean on any colour
rgb = np.where(alpha[..., None] > 0.01, (a - bg * (1 - alpha[..., None])) / np.maximum(alpha[..., None], 0.01), 0)
out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
img = Image.fromarray(out, 'RGBA'); img = img.crop(img.getbbox()); img.save(sys.argv[2])
# emblem = everything left of the wordmark: find the widest empty column gap
cols = (np.asarray(img)[..., 3] > 30).any(0); gaps = []; run = 0
for i, c in enumerate(cols):
    run = 0 if c else run + 1
    if run == 12: gaps.append(i - 11)
cut = next((g for g in gaps if g > img.width * 0.15), None)
em = img.crop((0, 0, cut, img.height)); em = em.crop(em.getbbox()); em.save(sys.argv[3])
print('bg', bg, 'logo', img.size, 'emblem', em.size, 'cut', cut)
