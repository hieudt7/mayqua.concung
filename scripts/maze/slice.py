"""Slices the Mê cung (letter maze) art (.docs/Mê cung) into web assets under public/assets/maze.

Run: python3 scripts/maze/slice.py [--sheets DIR]
Reuses the blob finder of scripts/bunny-race/slice.py. `--sheets` writes numbered contact sheets of every piece so the
pieces can be picked by number in sprite-names.json ({"sheet:index": "file-name"}).
"""
import argparse, glob, importlib.util, json, os
from PIL import Image, ImageChops, ImageDraw

HERE = os.path.dirname(__file__)
ROOT = os.path.join(HERE, '..', '..')
SRC = os.path.join(ROOT, '.docs', 'Mê cung')
OUT = os.path.join(ROOT, 'public', 'assets', 'maze')
spec = importlib.util.spec_from_file_location('race_slice', os.path.join(ROOT, 'scripts', 'bunny-race', 'slice.py'))
race = importlib.util.module_from_spec(spec)
spec.loader.exec_module(race)

SHEETS = {'bunny': 1, 'letters': 2, 'ui': 3, 'panels': 4, 'props': 5, 'items': 6}
BACKGROUNDS = {7: 'garden-path', 8: 'garden', 9: 'home'}

def sheet_path(n):
    return [f for f in glob.glob(os.path.join(SRC, '*.png')) if f.endswith(f'-{n}.png')][0]

def backgrounds():
    os.makedirs(os.path.join(OUT, 'bg'), exist_ok=True)
    for n, name in BACKGROUNDS.items():
        im = Image.open(sheet_path(n)).convert('RGB')
        im.thumbnail((1600, 1600), Image.LANCZOS)
        im.save(os.path.join(OUT, 'bg', f'{name}.webp'), quality=82, method=6)

# The animated letters: `chữ cái` holds, for each group of 8 letters, a sheet of IDLE frames and a sheet of WALK frames
# (8 rows of 8 frames, a letter per row). The sheets named ...-1 are the idle ones, ...-2 the walk ones (the walk frames
# move the feet more); swap IDLE_SUFFIX / WALK_SUFFIX if that is the other way round. The third pair is a copy of the second.
LETTER_DIR = os.path.join(SRC, 'chữ cái')
LETTER_SHEETS = [('14_31_27', '14_31_28'), ('14_31_34', '14_31_35')]
IDLE_SUFFIX, WALK_SUFFIX = '-1.png', '-2.png'
# file key of each letter, in the order of the rows (Ă Â Đ Ê have no ASCII name)
LETTER_KEYS = ['A', 'AW', 'AA', 'B', 'C', 'D', 'DD', 'E', 'EE', 'G', 'H', 'I', 'K', 'L', 'M', 'N']
PAD = 6

def valleys(alpha, axis, n, lo, hi):
    """Cuts a band of `alpha` into n parts along `axis` ('x' or 'y'): at each multiple of the nominal size, the emptiest line."""
    size = (alpha.width if axis == 'x' else alpha.height)
    step = size / n
    px = alpha.load()
    def filled(i):
        if axis == 'x':
            return sum(1 for y in range(lo, hi) if px[i, y] > 24)
        return sum(1 for x in range(lo, hi) if px[x, i] > 24)
    cuts = [0]
    for k in range(1, n):
        c = round(k * step)
        window = range(max(cuts[-1] + 20, c - int(step * 0.3)), min(size - 20, c + int(step * 0.3)) + 1)
        counts = {i: filled(i) for i in window}
        least = min(counts.values())
        spots = [i for i, v in counts.items() if v == least]
        cuts.append(spots[len(spots) // 2])
    cuts.append(size)
    return cuts

def main_part(piece):
    """The biggest piece of a frame (what is left of a neighbour that reached over the cut is dropped)."""
    found = race.blobs(piece, grow=0, min_area=200)
    if not found:
        return piece
    box, mask = max(found, key=lambda f: (f[0][2] - f[0][0]) * (f[0][3] - f[0][1]))
    return race.cut_piece(piece, box, mask)

def sheet_frames(path):
    """All 64 frames of a sheet: rows[8][8] of RGBA sprites, each cut by its own outline."""
    im = Image.open(path).convert('RGBA')
    alpha = im.getchannel('A')
    rows = valleys(alpha, 'y', 8, 0, alpha.width)
    out = []
    for r in range(8):
        band = alpha.crop((0, rows[r], alpha.width, rows[r + 1]))
        cols = valleys(band, 'x', 8, 0, band.height)
        out.append([main_part(im.crop((cols[c], rows[r], cols[c + 1], rows[r + 1]))) for c in range(8)])
    return out

def strip_of(frames):
    """One horizontal strip of 8 frames, every frame standing on the same line (the feet) and centred on the body."""
    anchors = []
    for f in frames:
        a = f.getchannel('A').point(lambda v: 255 if v > 24 else 0)
        px = a.load()
        xs = [x for y in range(0, f.height, 2) for x in range(0, f.width, 2) if px[x, y]]
        anchors.append((sum(xs) / len(xs), a.getbbox()[3]))
    left = max(a[0] for a in anchors); right = max(f.width - a[0] for f, a in zip(frames, anchors))
    up = max(a[1] for a in anchors); down = max(f.height - a[1] for f, a in zip(frames, anchors))
    cw, ch = round(left + right) + 2 * PAD, round(up + down) + 2 * PAD
    strip = Image.new('RGBA', (cw * 8, ch), (0, 0, 0, 0))
    for i, (f, (ax, ay)) in enumerate(zip(frames, anchors)):
        strip.paste(f, (i * cw + PAD + round(left - ax), PAD + round(up - ay)), f)
    return strip, cw, ch

def letters():
    meta = {}
    for kind, suffix in (('idle', IDLE_SUFFIX), ('walk', WALK_SUFFIX)):
        os.makedirs(os.path.join(OUT, 'letters', kind), exist_ok=True)
        keys = iter(LETTER_KEYS)
        for stamp_pair in LETTER_SHEETS:
            stamp = stamp_pair[0] if kind == 'idle' else stamp_pair[1]
            path = [f for f in glob.glob(os.path.join(LETTER_DIR, '*.png')) if stamp in f and f.endswith(suffix)]
            if not path:
                path = [f for f in glob.glob(os.path.join(LETTER_DIR, '*.png')) if stamp_pair[0] in f and f.endswith(suffix)] or [f for f in glob.glob(os.path.join(LETTER_DIR, '*.png')) if stamp_pair[1] in f and f.endswith(suffix)]
            rows = sheet_frames(path[0])
            for frames in rows:
                key = next(keys)
                strip, cw, ch = strip_of(frames)
                strip.save(os.path.join(OUT, 'letters', kind, f'{key}.webp'), quality=88, method=6)
                meta.setdefault(key, {})[kind] = {'w': cw, 'h': ch}
    json.dump(meta, open(os.path.join(ROOT, 'src', 'features', 'maze', 'letterMeta.json'), 'w'), indent=1)

# pieces cut by hand where the blob finder merges neighbours: name -> (sheet, box in sheet pixels)
MANUAL = {
    'house-a': ('props', (8, 22, 272, 306)), 'house-b': ('props', (286, 22, 550, 306)),
    'house-c': ('props', (560, 22, 820, 306)), 'house-d': ('props', (840, 22, 1100, 306)),
    'logo': ('ui', (8, 22, 725, 420)),
    'icon-home': ('ui', (738, 165, 855, 280)), 'icon-pause': ('ui', (868, 295, 985, 410)), 'icon-retry': ('ui', (1000, 298, 1112, 410)),
    'btn-start': ('ui', (20, 425, 405, 555)), 'btn-continue': ('ui', (415, 425, 768, 555)), 'btn-retry': ('ui', (778, 425, 1110, 555)),
    'btn-replay': ('ui', (20, 568, 365, 690)), 'btn-next': ('ui', (375, 568, 728, 690)), 'btn-other': ('ui', (20, 705, 418, 825)),
    'btn-collection': ('ui', (428, 705, 785, 825)),
    'ribbon-blank': ('ui', (22, 838, 555, 985)), 'ribbon-worlds': ('ui', (575, 838, 1108, 985)), 'ribbon-collection': ('ui', (330, 1255, 885, 1392)),
    'sound-on': ('items', (856, 436, 980, 568)), 'sound-off': ('items', (986, 436, 1108, 568)),
}

def manual():
    sheets = {k: Image.open(sheet_path(n)).convert('RGBA') for k, n in SHEETS.items() if k in {v[0] for v in MANUAL.values()}}
    found = {k: race.blobs(im, grow=0, min_area=300) for k, im in sheets.items()}
    boxes = {k: [b for kk, b in MANUAL.values() if kk == k] for k in sheets}
    for name, (key, box) in MANUAL.items():
        race.cut_by_box(sheets[key], box, found[key], boxes[key]).save(os.path.join(OUT, 'sprites', f'{name}.webp'), quality=90, method=6)

def sprites(sheet_dir, names):
    os.makedirs(os.path.join(OUT, 'sprites'), exist_ok=True)
    for key, n in SHEETS.items():
        if key == 'letters':
            continue
        im = Image.open(sheet_path(n)).convert('RGBA')
        found = race.blobs(im, grow=1, min_area=900)
        print(key, len(found), 'pieces')
        if sheet_dir:
            os.makedirs(sheet_dir, exist_ok=True)
            bg = Image.new('RGBA', im.size, (255, 0, 255, 255)); bg.alpha_composite(im)
            d = ImageDraw.Draw(bg)
            for i, (b, _) in enumerate(found):
                d.rectangle(b, outline=(0, 0, 0, 255), width=3)
                d.text((b[0] + 4, b[1] + 2), str(i), fill=(0, 0, 0, 255))
            bg.convert('RGB').save(os.path.join(sheet_dir, f'maze-{key}.png'))
        for i, (b, mask) in enumerate(found):
            name = names.get(f'{key}:{i}')
            if name:
                race.cut_piece(im, b, mask).save(os.path.join(OUT, 'sprites', f'{name}.webp'), quality=90, method=6)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--sheets')
    ap.add_argument('--only', choices=['letters', 'sprites'], help='redo only the animated letters, or only the UI sprites')
    ap.add_argument('--names', default=os.path.join(HERE, 'sprite-names.json'))
    args = ap.parse_args()
    names = json.load(open(args.names)) if os.path.exists(args.names) else {}
    if args.only in (None, 'letters'):
        letters()
    if args.only in (None, 'sprites'):
        backgrounds()
        sprites(args.sheets, names)
        manual()
    print('done', OUT)
