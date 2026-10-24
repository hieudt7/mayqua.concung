"""
Computes how every mascot frame is placed on the common 512×512 stage:  python3 scripts/mascot-fit.py
→ src/features/companion/animation/mascotFit.json  (needs Pillow). Everything is measured on the FEET:
 • feet width: one scale per character, chosen so the feet of the idle pose are FEET px wide (the cat and the bunny are
   drawn at different sizes; this makes their feet — and so their stance — equal). All poses of a character share it;
 • feet position: the lowest solid pixel of each pose sits on GROUND (the landing frame for jumps; frames of a pose keep
   their relative height) and the centre of the feet is the middle of the stage.
"Solid" = alpha > 200 so the soft ground shadow is ignored. The PNG files are not touched.
"""
import glob, json, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'assets', 'mascots')
OUT = os.path.join(ROOT, 'src', 'features', 'companion', 'animation', 'mascotFit.json')
N, GROUND, FEET, BAND = 512, 478, 150, 28  # stage, ground line, target feet width, rows (source px) counted as "feet"
num = lambda f: int(os.path.basename(f)[:-4])


def feet(path):
    a = Image.open(path).convert('RGBA').getchannel('A').point(lambda v: 255 if v > 200 else 0)
    bottom = a.getbbox()[3]
    band = a.crop((0, bottom - BAND, a.size[0], bottom))
    x0, _, x1, _ = band.getbbox()
    return bottom, x0, x1


fit = {}
for m in sorted(os.listdir(SRC)):
    poses = {os.path.basename(d): [feet(f) for f in sorted(glob.glob(d + '/*.png'), key=num)] for d in sorted(glob.glob(os.path.join(SRC, m, '*')))}
    s = FEET / (sum(b[2] - b[1] for b in poses['idle']) / len(poses['idle']))
    out = {}
    for pose, fr in poses.items():
        low = max(b[0] for b in fr)
        cx = sum((b[1] + b[2]) / 2 for b in fr) / len(fr)
        out[pose] = [{'x': round(N / 2 - cx * s, 2), 'y': round(GROUND - low * s, 2), 's': round(s, 4)} for _ in fr]
    fit[m] = out
    print(m, 'scale', round(s, 3), 'idle feet px', [b[2] - b[1] for b in poses['idle']][:3])
json.dump(fit, open(OUT, 'w'), separators=(',', ':'))
