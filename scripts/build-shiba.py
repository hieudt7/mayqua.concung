"""
Shiba mascot frames (offline, run by hand: python3 scripts/build-shiba.py).

Source: .docs/Mascot/shiba/happy/Ảnh ChatGPT … -1…-10.png – ten transparent sheets, each 4 columns × 2 rows = one
8-frame animation. Every frame is cut from its cell and scaled to the 512×512 the other mascots use (the character keeps its
place in the cell, so a loop does not jitter). Output: public/assets/mascots/shiba/<state>/<i>.png and the `shiba` entry of
src/data/asset-manifest.json. scripts/build-assets.mjs keeps both when it regenerates the other mascots.

The two sheets that came with the set but are not used: the 11–25 sheets on a blurred brown background (cannot be cut out
cleanly) and the sarcastic/angry ones (not for children).
"""
import json
import re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / '.docs/Mascot/shiba/happy'
OUT = ROOT / 'public/assets/mascots/shiba'
MANIFEST = ROOT / 'src/data/asset-manifest.json'
SIZE = 512

# sheet number → what it shows → the sprite state it plays as
STATES = {
    'happy': 1,       # fist up, sparkles
    'celebrate': 9,   # pom-poms
    'thinking': 6,    # sideways glance, hand on hip
    'pointing': 5,    # thumbs up
    'sad': 4,         # hugging a heart: "keep going"
    'jump': 3,        # cheering with a kick
}

# idle is not one of the sheets (they are all lively): a calm frame breathes, see breathing()
IDLE_FROM = (1, 0)  # sheet, frame
BREATH_STEPS = 5
BREATH_LOOP = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 3, 3, 2, 2, 1, 1]  # 1.6 s at the mascot's 10 fps, only 5 images


def cell_of(im, i):
    w, h = im.size
    cw, ch = w / 4, h / 2
    r, c = divmod(i, 4)
    return im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch))).resize((SIZE, SIZE), Image.LANCZOS)


def breathing(frame):
    """The frame stretched up a little, then back, standing on its feet: a slow breath."""
    left, top, right, bottom = frame.getchannel('A').getbbox()
    cx, foot = (left + right) / 2, bottom
    out = []
    for k in range(BREATH_STEPS):
        t = k / (BREATH_STEPS - 1)
        sy, sx = 1 + 0.03 * t, 1 - 0.012 * t
        # output → input mapping of a scale about (cx, foot)
        out.append(frame.transform(frame.size, Image.AFFINE, (1 / sx, 0, cx - cx / sx, 0, 1 / sy, foot - foot / sy), resample=Image.BICUBIC))
    return out


sheets = {int(re.search(r'-(\d+)\.png$', p.name).group(1)): p for p in SRC.glob('Ảnh ChatGPT*.png')}
manifest = json.loads(MANIFEST.read_text())
shiba = {}


def save(d, i, img):
    # 256-colour palette with alpha: a third of the size, indistinguishable at mascot size
    img.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(d / f'{i}.png', optimize=True)


for state, n in STATES.items():
    im = Image.open(sheets[n]).convert('RGBA')
    d = OUT / state
    d.mkdir(parents=True, exist_ok=True)
    for i in range(8):
        save(d, i, cell_of(im, i))
    shiba[state] = [f'/assets/mascots/shiba/{state}/{i}.png' for i in range(8)]

d = OUT / 'idle'
d.mkdir(parents=True, exist_ok=True)
for old in d.glob('*.png'):
    old.unlink()
steps = breathing(cell_of(Image.open(sheets[IDLE_FROM[0]]).convert('RGBA'), IDLE_FROM[1]))
for k, img in enumerate(steps):
    save(d, k, img)
shiba['idle'] = [f'/assets/mascots/shiba/idle/{k}.png' for k in BREATH_LOOP]

manifest['mascots']['shiba'] = shiba
MANIFEST.write_text(json.dumps(manifest, indent=2, ensure_ascii=False))
print({k: len(v) for k, v in shiba.items()})
