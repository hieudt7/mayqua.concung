"""Slices the Bunny Racing art (.docs/Bunny Racing) into web assets under public/assets/bunny-race.

Run: python3 scripts/bunny-race/slice.py
- bunny pose sheets (4x2 frames each) -> one horizontal strip per pose (frames share one crop box, so the animation does
  not jitter), used with CSS steps() animation
- backgrounds -> webp
- 'sprites' sheets (obstacles, props, UI) -> pieces found as connected blobs, saved as webp with alpha; `--list` writes
  numbered contact sheets to the folder given by --sheets so the pieces can be picked by number (see SPRITE_NAMES)
"""
import argparse, glob, json, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, '.docs', 'Bunny Racing')
OUT = os.path.join(ROOT, 'public', 'assets', 'bunny-race')

# bunny pose sheet number (the "-N" in the file name) -> pose name
POSES = {1: 'idle', 2: 'run', 3: 'sprint', 4: 'jump', 5: 'trip', 6: 'runhappy', 7: 'cheer', 8: 'cheer2', 9: 'sad', 10: 'win'}
# poses whose frames are lined up by the middle of the body (the bunny is in the air); the others stand on the ground
AIRBORNE = {'jump'}
SCALE = 0.6   # the same for every pose, so the bunny keeps its size when the pose changes
PAD = 10      # transparent margin around each frame (pixels at the final size): a neighbour frame can never bleed in

def by_suffix(folder, n):
    hits = [f for f in glob.glob(os.path.join(SRC, folder, '*.png')) if f.endswith(f'-{n}.png')]
    return hits[0] if hits else None

def centroid(alpha):
    """Centre of mass of the opaque pixels: steadier than the bounding box, which jumps when an ear or a foot moves."""
    w, h = alpha.size
    px = alpha.load()
    sx = sy = n = 0
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            if px[x, y] > 24:
                sx += x; sy += y; n += 1
    return sx / n, sy / n

def pose_frames(im):
    """The 8 sprites of a sheet in reading order. Each is cut out by its own outline, not by a grid cell, so nothing of a
    neighbouring frame (an ear, a foot) comes along."""
    found = blobs(im, grow=1, min_area=8000)
    if len(found) != 8:
        raise SystemExit(f'expected 8 sprites in a pose sheet, found {len(found)}')
    h = im.height
    found.sort(key=lambda f: ((f[0][1] + f[0][3]) / 2 > h / 2, f[0][0]))
    frames = []
    for box, mask in found:
        piece = im.crop(box)
        piece.putalpha(ImageChops.multiply(piece.getchannel('A'), mask))
        frames.append(piece)
    return frames

def strips():
    meta = {}
    for n, name in POSES.items():
        frames = pose_frames(Image.open(by_suffix('bunny pose', n)).convert('RGBA'))
        anchors = []
        for f in frames:
            cx, cy = centroid(f.getchannel('A'))
            bottom = f.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()[3]
            anchors.append((cx, cy if name in AIRBORNE else bottom))
        # canvas big enough for every frame placed on its anchor
        left = max(a[0] for a in anchors); right = max(f.width - a[0] for f, a in zip(frames, anchors))
        up = max(a[1] for a in anchors); down = max(f.height - a[1] for f, a in zip(frames, anchors))
        cw, ch = round((left + right) * SCALE) + 2 * PAD, round((up + down) * SCALE) + 2 * PAD
        strip = Image.new('RGBA', (cw * 8, ch), (0, 0, 0, 0))
        for i, (f, (ax, ay)) in enumerate(zip(frames, anchors)):
            sw, sh = round(f.width * SCALE), round(f.height * SCALE)
            small = f.resize((sw, sh), Image.LANCZOS)
            strip.paste(small, (i * cw + PAD + round((left - ax) * SCALE), PAD + round((up - ay) * SCALE)), small)
        os.makedirs(os.path.join(OUT, 'bunny'), exist_ok=True)
        strip.save(os.path.join(OUT, 'bunny', f'{name}.webp'), quality=88, method=6)
        meta[name] = {'frames': 8, 'w': cw, 'h': ch}
    return meta

def backgrounds():
    names = {7: 'stadium-view', 8: 'stadium-side', 9: 'finish'}
    os.makedirs(os.path.join(OUT, 'bg'), exist_ok=True)
    for n, name in names.items():
        im = Image.open(by_suffix('assest', n)).convert('RGB')
        im.thumbnail((1600, 1600), Image.LANCZOS)
        im.save(os.path.join(OUT, 'bg', f'{name}.webp'), quality=82, method=6)

def blobs(im, grow=1, min_area=900):
    """The opaque pieces of a sheet as (box, mask): the box holds every opaque pixel of the piece (whole outline and glow
    included), the mask keeps that piece's own pixels only. `grow` merges parts that nearly touch (a flag and its pole)."""
    a = im.getchannel('A').point(lambda v: 255 if v > 24 else 0)
    s = 4
    # a cell counts as opaque if ANY pixel in it is (a thin outline must not fall between the samples)
    small = a.reduce(s).point(lambda v: 255 if v > 0 else 0).filter(ImageFilter.MaxFilter(grow * 2 + 1))
    px, (w, h) = small.load(), small.size
    seen = [[False] * w for _ in range(h)]
    out = []
    for y in range(h):
        for x in range(w):
            if px[x, y] and not seen[y][x]:
                stack, xs, ys = [(x, y)], [], []
                seen[y][x] = True
                while stack:
                    cx, cy = stack.pop()
                    xs.append(cx); ys.append(cy)
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and px[nx, ny] and not seen[ny][nx]:
                            seen[ny][nx] = True; stack.append((nx, ny))
                if len(xs) >= min_area // (s * s):
                    x0, y0 = min(xs), min(ys)
                    cells = Image.new('L', (max(xs) - x0 + 1, max(ys) - y0 + 1), 0)
                    cp = cells.load()
                    for cx, cy in zip(xs, ys):
                        cp[cx - x0, cy - y0] = 255
                    # only this piece's box is built (a full-sheet mask per piece is slow)
                    mask = cells.resize((cells.width * s, cells.height * s), Image.NEAREST)
                    out.append(((x0 * s, y0 * s, x0 * s + mask.width, y0 * s + mask.height), mask))
    out.sort(key=lambda b: (b[0][1] // 60, b[0][0]))
    return out

def cut_piece(im, box, mask):
    """A piece cut by its own outline, with the empty border trimmed."""
    piece = im.crop(box)
    piece.putalpha(ImageChops.multiply(piece.getchannel('A'), mask))
    bb = piece.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return piece.crop(bb) if bb else piece

def keep_main(piece, erode=5):
    """Keeps the biggest piece of a crop even where a neighbour's outline touches it: the touching part is thin, so it is cut
    by shrinking the shape, taking the biggest part, and growing it back (inside the original outline)."""
    a = piece.getchannel('A').point(lambda v: 255 if v > 24 else 0).filter(ImageFilter.MinFilter(erode))
    w, h = a.size
    px = a.load()
    seen = [[False] * w for _ in range(h)]
    best = []
    for y in range(h):
        for x in range(w):
            if px[x, y] and not seen[y][x]:
                stack, comp = [(x, y)], []
                seen[y][x] = True
                while stack:
                    cx, cy = stack.pop()
                    comp.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and px[nx, ny] and not seen[ny][nx]:
                            seen[ny][nx] = True; stack.append((nx, ny))
                if len(comp) > len(best):
                    best = comp
    if not best:
        return piece
    core = Image.new('L', (w, h), 0)
    cp = core.load()
    for x, y in best:
        cp[x, y] = 255
    core = core.filter(ImageFilter.MaxFilter(erode))
    piece = piece.copy()
    piece.putalpha(ImageChops.multiply(piece.getchannel('A'), core))
    bb = piece.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return piece.crop(bb) if bb else piece

def cut_by_box(im, box, found, boxes=(), erode=5):
    """The piece under the centre of `box`, cut by its own outline (the white edge of a button is part of it). Buttons whose
    edges touch form one piece: then `boxes` (all the boxes of the sheet) tell where one ends and the next begins, and each
    pixel of the touching edge goes to the nearest box. With no piece under the centre, the crop of `box` is cleaned."""
    cx, cy = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
    hit = [f for f in found if f[0][0] <= cx < f[0][2] and f[0][1] <= cy < f[0][3] and f[1].getpixel((cx - f[0][0], cy - f[0][1])) > 0]
    if not hit:
        return isolate(im.crop(box))
    b, mask = min(hit, key=lambda f: (f[0][2] - f[0][0]) * (f[0][3] - f[0][1]))
    mates = [o for o in boxes if o != box and b[0] <= (o[0] + o[2]) // 2 < b[2] and b[1] <= (o[1] + o[3]) // 2 < b[3] and mask.getpixel(((o[0] + o[2]) // 2 - b[0], (o[1] + o[3]) // 2 - b[1])) > 0]
    if not mates:
        return cut_piece(im, b, mask)
    piece = im.crop(b)
    alpha = ImageChops.multiply(piece.getchannel('A'), mask)
    ap = alpha.load()
    rects = [tuple(v - o for v, o in zip(r, (b[0], b[1], b[0], b[1]))) for r in [box, *mates]]
    own, others = rects[0], rects[1:]
    mid = lambda r: ((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)
    ocx, ocy = mid(own)
    def valley(lo, hi, count):
        """Where two touching pieces meet: the emptiest line between their centres (the middle if several are as empty)."""
        lo, hi = int(max(lo, 0)), int(hi)
        counts = [count(i) for i in range(lo, hi + 1)]
        least = min(counts)
        spots = [lo + i for i, c in enumerate(counts) if c == least]
        return spots[len(spots) // 2]
    # for each neighbour, the line that separates it from us, and which side of it is ours
    cuts = []
    for o in others:
        mcx, mcy = mid(o)
        if abs(mcx - ocx) >= abs(mcy - ocy):
            ys = range(max(own[1], 0), min(own[3], alpha.height))
            x = valley(min(ocx, mcx), max(ocx, mcx), lambda c: sum(1 for y in ys if c < alpha.width and ap[c, y] > 24))
            cuts.append(('x', x, ocx < mcx))
        else:
            xs = range(max(own[0], 0), min(own[2], alpha.width))
            y = valley(min(ocy, mcy), max(ocy, mcy), lambda r: sum(1 for x in xs if r < alpha.height and ap[x, r] > 24))
            cuts.append(('y', y, ocy < mcy))
    def dist2(x, y, r):
        dx, dy = max(r[0] - x, 0, x - r[2]), max(r[1] - y, 0, y - r[3])
        return dx * dx + dy * dy
    for y in range(alpha.height):
        for x in range(alpha.width):
            if not ap[x, y]:
                continue
            ours = dist2(x, y, own) <= 18 * 18
            for axis, at, ours_is_low in cuts:
                v = x if axis == 'x' else y
                ours = ours and ((v <= at) if ours_is_low else (v >= at))
            if not ours:
                ap[x, y] = 0
    piece.putalpha(alpha)
    bb = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    # what is left of a neighbour that reached into the box is a separate crumb: keep the biggest piece only
    return keep_main(piece.crop(bb) if bb else piece, erode)

SHEETS = {'props': 5, 'ui': 2, 'panels': 3, 'question': 4, 'items': 6, 'mascots': 0}

# pieces cut by hand from the 'ui' sheet (the blob finder merges buttons that sit in one row): name -> box
UI_CROPS = {
    'btn-start': (28, 355, 384, 462), 'btn-confirm': (758, 355, 1095, 462), 'btn-continue': (28, 478, 384, 585),
    'btn-retry': (392, 478, 748, 585), 'btn-replay': (758, 478, 1095, 585), 'btn-other': (376, 600, 755, 708),
    'icon-home': (28, 745, 142, 857), 'icon-pause': (264, 745, 380, 857), 'icon-sound': (983, 745, 1097, 857),
    'ribbon-age': (580, 1115, 1100, 1245), 'ribbon-blank': (32, 1000, 548, 1128),
    'track': (114, 884, 1108, 992), 'track-bunny': (28, 878, 110, 990),
}

# accessories cut by hand from the 'items' sheet (assest ...-6): several of them touch in one blob
ACCESSORY_CROPS = {
    'acc-cap-blue': (28, 38, 272, 208), 'acc-cap-yellow': (272, 40, 498, 208), 'acc-cap-green': (498, 40, 738, 208),
    'acc-bow-pink': (738, 52, 922, 208), 'acc-bow-blue': (926, 56, 1110, 200), 'acc-crown': (32, 222, 238, 404),
    'acc-medal': (256, 210, 402, 410), 'acc-trophy': (406, 210, 614, 416), 'acc-clip-strawberry': (608, 252, 778, 390),
    'acc-clip-star': (806, 268, 968, 378), 'acc-clip-carrot': (972, 250, 1110, 398),
    'acc-shirt-blue': (12, 422, 224, 612), 'acc-shirt-yellow': (224, 428, 428, 612), 'acc-shirt-pink': (426, 428, 628, 612),
    'acc-shirt-green': (628, 428, 838, 612),
}
UI_ITEM_CROPS = {'btn-claim': (28, 600, 370, 708), 'ribbon-reward': (15, 1255, 330, 1362), 'ribbon-collection': (335, 1255, 592, 1362)}

# pieces that are not used but touch used ones: they tell the cutter where a used piece ends
DECOYS = [(595, 1255, 838, 1362), (840, 1255, 1110, 1362), (758, 600, 1095, 708), (150, 745, 262, 857), (386, 745, 498, 857), (505, 745, 617, 857), (623, 745, 737, 857), (745, 745, 857, 857), (865, 745, 977, 857)]

def isolate(piece, grow=1):
    """Keeps the biggest piece in a crop and clears the crumbs of its neighbours, then trims the empty border."""
    found = blobs(piece, grow=grow, min_area=400)
    if found:
        box, mask = max(found, key=lambda f: (f[0][2] - f[0][0]) * (f[0][3] - f[0][1]))
        return cut_piece(piece, box, mask)
    return piece

def ui_crops():
    os.makedirs(os.path.join(OUT, 'sprites'), exist_ok=True)
    ui = Image.open(by_suffix('assest', 2)).convert('RGBA')
    found = blobs(ui, grow=0, min_area=300)
    boxes = [*{**UI_CROPS, **UI_ITEM_CROPS}.values(), *DECOYS]
    for name, box in {**UI_CROPS, **UI_ITEM_CROPS}.items():
        (isolate(ui.crop(box)) if name.startswith('track') else cut_by_box(ui, box, found, boxes)).save(os.path.join(OUT, 'sprites', f'{name}.webp'), quality=90, method=6)
    items = Image.open(by_suffix('assest', 6)).convert('RGBA')
    found = blobs(items, grow=0, min_area=300)
    for name, box in ACCESSORY_CROPS.items():
        cut_by_box(items, box, found, list(ACCESSORY_CROPS.values()), erode=11).save(os.path.join(OUT, 'sprites', f'{name}.webp'), quality=90, method=6)

def sprites(sheet_dir=None, names=None):
    names = names or {}
    for key, n in SHEETS.items():
        f = by_suffix('assest', n) if n else [p for p in glob.glob(os.path.join(SRC, 'assest', '*.png')) if p.endswith('12_43_04 24 thg 10, 2026.png')][0]
        im = Image.open(f).convert('RGBA')
        found = blobs(im)
        print(key, len(found), 'pieces')
        if sheet_dir:
            os.makedirs(sheet_dir, exist_ok=True)
            sheet = im.copy().convert('RGBA')
            bg = Image.new('RGBA', sheet.size, (255, 0, 255, 255)); bg.alpha_composite(sheet)
            d = ImageDraw.Draw(bg)
            for i, (b, _) in enumerate(found):
                d.rectangle(b, outline=(0, 0, 0, 255), width=3)
                d.text((b[0] + 4, b[1] + 2), str(i), fill=(0, 0, 0, 255))
            bg.convert('RGB').save(os.path.join(sheet_dir, f'{key}.png'))
        os.makedirs(os.path.join(OUT, 'sprites'), exist_ok=True)
        for i, (b, mask) in enumerate(found):
            name = names.get(f'{key}:{i}')
            if name:
                cut_piece(im, b, mask).save(os.path.join(OUT, 'sprites', f'{name}.webp'), quality=90, method=6)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--sheets', help='write numbered contact sheets of the sprite pieces here')
    ap.add_argument('--crops-only', action='store_true', help='redo only the hand-cut UI pieces and accessories (fast)')
    ap.add_argument('--names', default=os.path.join(os.path.dirname(__file__), 'sprite-names.json'), help='JSON: {"sheet:index": "file-name"}')
    args = ap.parse_args()
    names = json.load(open(args.names)) if os.path.exists(args.names) else {}
    if args.crops_only:
        ui_crops()
        sys.exit(0)
    meta = strips()
    backgrounds()
    sprites(args.sheets, names)
    ui_crops()
    # the app reads the strip sizes from here (the strips themselves are served from public/)
    json.dump(meta, open(os.path.join(ROOT, 'src', 'features', 'bunnyrace', 'stripMeta.json'), 'w'), indent=1)
    print('done', OUT)
