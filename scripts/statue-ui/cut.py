"""
Cuts the designer's asset sheet (docs/Tô Tượng/design/image copy.png, 1536×1024) into transparent PNGs for the statue
game:  python3 scripts/statue-ui/cut.py [name ...]      (needs Pillow only)

Each asset = a rectangle of the sheet + how to separate it from the pastel background:
  flood  – background found by flood fill from the crop's border; a pixel counts as background only while it stays close
           to its neighbour (smooth gradient) AND to the background colour estimated from the border ring. The mask is
           median-filtered (removes specks), softened, and the result trimmed to its bounding box.
  rrect / circle – keep a rounded rectangle / circle (buttons, wells whose edge is the shape itself).
Output is 2× upscaled (Lanczos + light unsharp) into public/assets/statue-ui/<name>.png, and manifest.json (also written to
src/features/creative/statue/studio/uiManifest.json) records each crop's position in sheet pixels and where the visible
pixels start, so the game can place every asset at its original sheet coordinates.
"""
import json, os, sys
from collections import deque
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SHEETS = {
    'ui': os.path.join(ROOT, 'docs', 'Tô Tượng', 'design', 'image copy.png'),
    'pack': os.path.join(ROOT, 'docs', 'Tô Tượng', 'design', 'Cute Bunny Painting Game Sticker Pack.png'),
}
OUT = os.path.join(ROOT, 'public', 'assets', 'statue-ui')
MANIFEST_SRC = os.path.join(ROOT, 'src', 'features', 'creative', 'statue', 'studio', 'uiManifest.json')
S = 2

F = lambda a=14, b=44: ('flood', (a, b))
CONST = lambda a=10, b=30: ('flood', (a, b, 'const'))
ASSETS = {
    'btn-home': ((512, 42, 68, 68), ('circle', 0)),
    'btn-undo': ((588, 42, 68, 68), ('circle', 0)),
    'btn-camera': ((664, 42, 68, 68), ('circle', 0)),
    'btn-check': ((738, 40, 72, 72), ('circle', 0)),
    'btn-redo': ((582, 118, 60, 64), ('rrect', 16)),
    'btn-trash': ((643, 118, 60, 64), ('rrect', 16)),
    'tab-paint': ((514, 192, 184, 78), ('rrect', 28)),
    'tab-mix': ((702, 192, 186, 78), ('rrect', 28)),
    'act-album': ((557, 274, 272, 48), ('rrect', 24)),
    'act-other': ((557, 319, 272, 48), ('rrect', 24)),
    'act-mix': ((557, 362, 272, 48), ('rrect', 24)),
    'tools-rail': ((903, 55, 95, 306), ('rrect', 30)),
    'statue-bunny': ((44, 501, 95, 94), CONST()),
    'statue-cat': ((164, 497, 110, 103), CONST()),
    'statue-bear': ((38, 618, 70, 76), CONST()),
    'statue-dino': ((123, 618, 70, 76), CONST()),
    'statue-dino2': ((209, 618, 66, 76), CONST()),
    'statue-unicorn': ((38, 709, 70, 70), CONST()),
    'statue-car': ((123, 712, 70, 64), CONST()),
    'statue-house': ((209, 709, 64, 70), CONST()),
    'brush-flat': ((586, 484, 50, 196), F(14, 44)),
    'brush-round': ((640, 484, 40, 196), F(14, 44)),
    'brush-fine': ((684, 494, 32, 186), F(14, 44)),
    'brush-fan': ((716, 482, 58, 198), F(14, 44)),
    'brush-angle': ((780, 480, 42, 200), F(14, 44)),
    'btn-minus': ((324, 736, 40, 40), ('circle', 0)),
    'btn-plus': ((469, 736, 40, 40), ('circle', 0)),
    'drop': ((533, 728, 36, 43), F(14, 44), 'ui'),
    'wash': ((733, 692, 110, 100), ('rrect', 28)),
    'tray': ((848, 442, 392, 240), F(12, 60), 'ui'),
    'cup-board': ((1252, 425, 278, 262), F(12, 46)),
    'cup': ((1256, 428, 162, 172), ('poly', [(6, 6), (156, 6), (143, 128), (104, 150), (34, 156), (18, 150)]), 'ui'),
    'sponge': ((1364, 546, 138, 100), ('yellow', 0), 'ui'),
    'btn-clear-mix': ((1437, 687, 82, 92), ('rrect', 24)),
    'rail-rotate': ((322, 810, 64, 72), ('rrect', 20)),
    'rail-zoom-in': ((322, 885, 64, 70), ('rrect', 20)),
    'rail-zoom-out': ((322, 952, 64, 70), ('rrect', 20)),
    'title-paint': ((40, 38, 678, 186), ('rect', 0), 'pack'),
    'title-mix': ((44, 226, 660, 180), ('rect', 0), 'pack'),
    'ribbon-done': ((30, 396, 460, 104), ('rect', 0), 'pack'),
    'card-done': ((106, 506, 398, 112), ('rect', 0), 'pack'),
    'bubble': ((500, 405, 270, 150), F(14,50), 'pack'),
    'mascot-brush': ((758, 56, 262, 392), F(14,50), 'pack'),
    'mascot-palette': ((1172, 158, 250, 352), F(14,50), 'pack'),
    'mascot-small': ((1000, 385, 105, 125), F(14,50), 'pack'),
    'star-face': ((1070, 50, 120, 115), F(14,50), 'pack'),
    'fx-sparkle': ((1330, 70, 80, 90), F(14,50), 'pack'),
    'fx-heart': ((1430, 405, 90, 85), F(14,50), 'pack'),
    'fx-flower': ((1220, 35, 105, 105), F(14,50), 'pack'),
    'prop-table': ((835, 605, 260, 160), F(14,50), 'pack'),
    'prop-window': ((1210, 550, 215, 180), F(14,50), 'pack'),
    'prop-plant-a': ((1115, 545, 100, 200), F(14,50), 'pack'),
    'prop-plant-big': ((1395, 545, 115, 210), F(14,50), 'pack'),
    'prop-plant-left': ((850, 770, 150, 175), F(14,50), 'pack'),
    'prop-bench': ((1038, 794, 232, 128), F(14,50), 'pack'),
    'prop-flowers': ((1312, 762, 164, 168), F(14,50), 'pack'),
    'fx-drop': ((1414, 110, 78, 84), F(14,50), 'pack'),
    'fx-swirl': ((490, 640, 190, 150), F(14,50), 'pack'),
    'fx-stroke': ((55, 625, 210, 140), F(14,50), 'pack'),
    'fx-splash': ((308, 640, 108, 122), F(14,50), 'pack'),
}
# the nine basic-colour wells (centres in sheet pixels, radius 29): palette panel rows/columns
for ci, cname in enumerate(['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'white']):
    cx = (380, 448, 517)[ci % 3]
    cy = (513, 580, 647)[ci // 3]
    ASSETS['well-' + cname] = ((cx - 30, cy - 30, 60, 60), ('circle', 0))


def bg_estimate(img):
    w, h = img.size
    px = img.load()
    avg = lambda pts: tuple(sum(p[i] for p in pts) / len(pts) for i in range(3))
    top = [avg([px[x, 0], px[x, 1]]) for x in range(w)]
    bot = [avg([px[x, h - 1], px[x, h - 2]]) for x in range(w)]
    lef = [avg([px[0, y], px[1, y]]) for y in range(h)]
    rig = [avg([px[w - 1, y], px[w - 2, y]]) for y in range(h)]
    est = [None] * (w * h)
    for y in range(h):
        v = y / max(1, h - 1)
        for x in range(w):
            u = x / max(1, w - 1)
            est[y * w + x] = tuple((1 - v) * top[x][i] + v * bot[x][i] + (1 - u) * lef[y][i] + u * rig[y][i]
                                   - ((1 - u) * (1 - v) * top[0][i] + u * (1 - v) * top[w - 1][i] + (1 - u) * v * bot[0][i] + u * v * bot[w - 1][i]) for i in range(3))
    return est


def flood_alpha(img, tol, tol_bg=36, const=False):
    w, h = img.size
    px = img.load()
    if const:
        ring = [px[x, 0] for x in range(w)] + [px[x, h - 1] for x in range(w)] + [px[0, y] for y in range(h)] + [px[w - 1, y] for y in range(h)]
        med = tuple(sorted(c[i] for c in ring)[len(ring) // 2] for i in range(3))
        est = [med] * (w * h)
    else:
        est = bg_estimate(img)
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not seen[y * w + x]:
                q.append((x, y)); seen[y * w + x] = 1
    for y in range(h):
        for x in (0, w - 1):
            if not seen[y * w + x]:
                q.append((x, y)); seen[y * w + x] = 1
    while q:
        x, y = q.popleft()
        c = px[x, y]
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                n = px[nx, ny]
                e = est[ny * w + nx]
                if abs(n[0] - c[0]) + abs(n[1] - c[1]) + abs(n[2] - c[2]) <= tol and abs(n[0] - e[0]) + abs(n[1] - e[1]) + abs(n[2] - e[2]) <= tol_bg:
                    seen[ny * w + nx] = 1; q.append((nx, ny))
    a = Image.new('L', (w, h), 255)
    ap = a.load()
    for y in range(h):
        for x in range(w):
            if seen[y * w + x]:
                ap[x, y] = 0
    return a


def shape_alpha(size, mode, r):
    w, h = size
    if mode == 'yellow':  # colour key for the (strongly yellow) sponge: r holds the crop
        return r
    if mode == 'poly':  # r = polygon in crop-relative sheet pixels
        k = 4
        m = Image.new('L', (w * k, h * k), 0)
        ImageDraw.Draw(m).polygon([(x * S * k, y * S * k) for x, y in r], fill=255)
        return m.resize((w, h), Image.LANCZOS)
    k = 4
    m = Image.new('L', (w * k, h * k), 0)
    d = ImageDraw.Draw(m)
    if mode == 'circle':
        d.ellipse((0, 0, w * k - 1, h * k - 1), fill=255)
    else:
        d.rounded_rectangle((0, 0, w * k - 1, h * k - 1), radius=r * k, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def keep_largest(a, frac=0.04):
    """Drop every island of the mask except the biggest ones (stray background specks)."""
    w, h = a.size
    px = a.load()
    seen = bytearray(w * h)
    comps = []
    for sy in range(h):
        for sx in range(w):
            if px[sx, sy] > 127 and not seen[sy * w + sx]:
                q = deque([(sx, sy)]); seen[sy * w + sx] = 1; pts = []
                while q:
                    x, y = q.popleft(); pts.append((x, y))
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny] > 127:
                            seen[ny * w + nx] = 1; q.append((nx, ny))
                comps.append(pts)
    if not comps:
        return a
    big = max(len(c) for c in comps)
    out = Image.new('L', (w, h), 0)
    op = out.load()
    for c in comps:
        if len(c) >= big * frac:
            for x, y in c:
                op[x, y] = 255
    return out


def cut(sheet, name, spec):
    (x, y, w, h), (mode, p) = spec[:2]
    sheet_key = spec[2] if len(spec) > 2 else 'ui'
    if sheet_key == 'pack' or mode in ('circle', 'rrect'):
        # a circle / rounded rectangle needs no cutting: the game shows that part of the sheet through a CSS sprite
        old = os.path.join(OUT, name + '.png')
        if os.path.exists(old):
            os.remove(old)
        return {'x': x, 'y': y, 'w': w, 'h': h, 'ox': 0, 'oy': 0, 'pw': w, 'ph': h, 'sprite': sheet_key, 'shape': mode if mode in ('circle', 'rrect') else 'rect', 'r': p if mode == 'rrect' else 0}
    single = len(spec) > 2  # sticker-pack assets are single objects: stray bits of neighbours are dropped
    crop = sheet.crop((x, y, x + w, y + h)).convert('RGB')
    big = crop.resize((w * S, h * S), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    if mode == 'flood':
        a = flood_alpha(crop, p[0], p[1] if len(p) > 1 else 36, len(p) > 2).resize((w * S, h * S), Image.NEAREST)
        a = a.filter(ImageFilter.MedianFilter(7))
        a = keep_largest(a, 0.02 if name.startswith(('title', 'ribbon', 'card')) else 0.35 if single else 0.04)
        # fill pinholes inside the object, then soften the edge
        inv = keep_largest(a.point(lambda v: 255 - v))
        a = a.point(lambda v: v)
        a = Image.eval(inv, lambda v: 255 - v) if inv.getbbox() is None else a
        # close pinholes, shave the bleed of the background glow off the rim, round the contour
        a = a.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MinFilter(3))
        a = a.filter(ImageFilter.GaussianBlur(1.6)).point(lambda v: 0 if v < 110 else 255 if v > 170 else int((v - 110) / 60 * 255))
    elif mode == 'yellow':
        px = big.load()
        key = Image.new('L', big.size, 0)
        kp = key.load()
        for yy in range(big.size[1]):
            for xx in range(big.size[0]):
                r_, g_, b_ = px[xx, yy]
                if r_ > 205 and g_ > 178 and b_ < 150 and r_ - b_ > 90 and g_ - b_ > 70:
                    kp[xx, yy] = 255
        a = keep_largest(key.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MedianFilter(7)), 0.5).filter(ImageFilter.GaussianBlur(1.4)).point(lambda v: 0 if v < 110 else 255 if v > 170 else int((v - 110) / 60 * 255))
    else:
        a = shape_alpha((w * S, h * S), mode, p if mode == 'poly' else p * S).filter(ImageFilter.MinFilter(5))  # inset 1 px: no background fringe around buttons
    out = big.convert('RGBA')
    out.putalpha(a)
    box = a.getbbox() or (0, 0, w * S, h * S)
    out = out.crop(box)
    out.save(os.path.join(OUT, name + '.png'), optimize=True)
    return {'x': x, 'y': y, 'w': w, 'h': h, 'ox': box[0] / S, 'oy': box[1] / S, 'pw': out.size[0] / S, 'ph': out.size[1] / S}


def main():
    only = set(sys.argv[1:])
    os.makedirs(OUT, exist_ok=True)
    sheets = {k: Image.open(v).convert('RGB') for k, v in SHEETS.items()}
    manifest = {}
    for name, spec in ASSETS.items():
        if only and name not in only:
            continue
        manifest[name] = cut(sheets[spec[2] if len(spec) > 2 else 'ui'], name, spec)
    for key, path in SHEETS.items():  # the two sheets, re-encoded smaller, are what the sprites are cut from
        Image.open(path).convert('RGBA').save(os.path.join(OUT, 'sheet-%s.webp' % key), lossless=True, method=6)  # keeps the transparency
    json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1)
    json.dump(manifest, open(MANIFEST_SRC, 'w'), indent=1)
    print('cut', len(manifest), 'assets')


if __name__ == '__main__':
    main()
