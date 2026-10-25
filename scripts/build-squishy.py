"""
Squishy (bánh bao) mascot frames (offline, run by hand: python3 scripts/build-squishy.py; needs numpy + scipy).

Source: .docs/Mascot/bánh bao squishy/*.png – one transparent sheet per pose: ILDE/happy/Pointing/thinking are a strip of
8 equal cells, celebrate/counting are 4 columns × 2 rows. Every cell is cleaned (the sheets carry stray low-alpha specks),
scaled to the 512×512 the other mascots use and written to public/assets/mascots/squishy/<state>/<i>.png, plus the `squishy`
entry of src/data/asset-manifest.json. scripts/build-assets.mjs keeps both when it regenerates the other mascots.

Within a state all frames share one scale and one baseline (a hop stays a hop); the scale is chosen so the bun body is the
same size in every state. The idle sheet is not an animation (its frames sit at random heights): idle is the first, calm
frame squashed and stretched a little, see breathing(). The kit has no sad/jump pose: the app falls back to thinking/celebrate (see mascotFrames).
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / '.docs/Mascot/bánh bao squishy'
OUT = ROOT / 'public/assets/mascots/squishy'
MANIFEST = ROOT / 'src/data/asset-manifest.json'
SIZE = 512
BODY_W = 380       # target width of the bun body (the median frame) inside the 512 square
MARGIN = 6
MIN_PART = 120     # px² (source resolution): smaller connected parts are specks, not stars/hearts

# state → (sheet, columns, rows)
IDLE_SHEET = ('ILDE.png', 8, 1)
BREATH_STEPS = 5
BREATH_LOOP = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 3, 3, 2, 2, 1, 1]  # 1.6 s at the mascot's 10 fps, only 5 images
SHEETS = {
    'happy': ('happy.png', 8, 1),
    'celebrate': ('celebrate.png', 4, 2),
    'thinking': ('thinking.png', 8, 1),
    'pointing': ('Pointing.png', 8, 1),
    'counting': ('counting.png', 4, 2),
}


def clean(cell):
    """Drop the specks: keep the semi-transparent edge only next to a part big enough to be the bun or a sparkle."""
    a = np.array(cell.getchannel('A'))
    labels, n = ndimage.label(a > 60, structure=np.ones((3, 3)))
    if n:
        sizes = ndimage.sum(np.ones_like(a), labels, range(1, n + 1))
        keep = np.isin(labels, [i + 1 for i, s in enumerate(sizes) if s >= MIN_PART])
    else:
        keep = np.zeros(a.shape, bool)
    near = ndimage.binary_dilation(keep, iterations=3)
    a = np.where(near, a, 0).astype(np.uint8)
    out = cell.copy()
    out.putalpha(Image.fromarray(a))
    return out


def cells_of(path, cols, rows):
    im = Image.open(path).convert('RGBA')
    w, h = im.size
    cw, ch = w / cols, h / rows
    return [clean(im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))) for r in range(rows) for c in range(cols)]


def fit(frames):
    """The frames on a shared scale and baseline: one 512×512 image per frame."""
    boxes = [f.getchannel('A').getbbox() for f in frames]
    widths = sorted(b[2] - b[0] for b in boxes)
    top, bottom = min(b[1] for b in boxes), max(b[3] for b in boxes)
    uw = max(b[2] - b[0] for b in boxes)
    scale = min(BODY_W / widths[len(widths) // 2], (SIZE - 2 * MARGIN) / uw, (SIZE - 2 * MARGIN) / (bottom - top))
    out = []
    for f, (l, _, r, _) in zip(frames, boxes):
        part = f.crop((l, top, r, bottom))
        part = part.resize((max(1, round(part.width * scale)), max(1, round(part.height * scale))), Image.LANCZOS)
        img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
        img.paste(part, ((SIZE - part.width) // 2, SIZE - MARGIN - part.height), part)  # standing on the same baseline
        out.append(img)
    return out


def breathing(frame):
    """The frame stretched up a little, then back, standing on its feet: a slow breath (a soft bun: a touch of squash too)."""
    left, top, right, bottom = frame.getchannel('A').getbbox()
    cx, foot = (left + right) / 2, bottom
    out = []
    for k in range(BREATH_STEPS):
        t = k / (BREATH_STEPS - 1)
        sy, sx = 1 + 0.04 * t, 1 - 0.02 * t
        out.append(frame.transform(frame.size, Image.AFFINE, (1 / sx, 0, cx - cx / sx, 0, 1 / sy, foot - foot / sy), resample=Image.BICUBIC))
    return out


def save(d, i, img):
    # 256-colour palette with alpha: a third of the size, indistinguishable at mascot size
    img.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(d / f'{i}.png', optimize=True)


manifest = json.loads(MANIFEST.read_text())
squishy = {}
for state, (sheet, cols, rows) in SHEETS.items():
    d = OUT / state
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob('*.png'):
        old.unlink()
    frames = fit(cells_of(SRC / sheet, cols, rows))
    for i, img in enumerate(frames):
        save(d, i, img)
    squishy[state] = [f'/assets/mascots/squishy/{state}/{i}.png' for i in range(len(frames))]

d = OUT / 'idle'
d.mkdir(parents=True, exist_ok=True)
for old in d.glob('*.png'):
    old.unlink()
for k, img in enumerate(breathing(fit(cells_of(SRC / IDLE_SHEET[0], *IDLE_SHEET[1:])[:1])[0])):
    save(d, k, img)
squishy['idle'] = [f'/assets/mascots/squishy/idle/{k}.png' for k in BREATH_LOOP]

manifest['mascots']['squishy'] = squishy
MANIFEST.write_text(json.dumps(manifest, indent=2, ensure_ascii=False))
print({k: len(v) for k, v in squishy.items()})
