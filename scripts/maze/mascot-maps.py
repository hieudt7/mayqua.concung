"""Builds the Mê cung bánh bao (mascot maze) maps from the pictures in .docs/mecungmascot.

Run: python3 scripts/maze/mascot-maps.py [--debug DIR]
Every picture is the same island: the bánh bao mascot on a sand patch at the top left, a sand path winding down to its house at
the bottom right. The mascot and the little "drag here" hint are painted into the pictures; they are painted over with the
surrounding colours (our own live mascot stands there instead). The path is light sand-coloured, so it is found by colour (the
same way scripts/maze/maps.py does it) and kept as a grid of walkable cells. Difficulty comes from the pictures themselves:
  the single "Mê cung đảo mây bánh bao kawaii" picture is the easy one, the ten "18_24_49…56" pictures have wide corridors
  (medium), the ten "18_24_32…41" pictures are the dense ones (hard); inside a group the levels go by the length of the way home.
Output:
  public/assets/mascot-maze/maps/map-N.webp     the picture shown in the game (mascot and hint painted over)
  public/assets/mascot-maze/maps/thumb-N.webp   a small picture for the level list
  src/features/mascotmaze/mapData.json          grid, start, door, bonus stars and the difficulty of every level
"""
import argparse, base64, colorsys, glob, json, os, re, sys
from collections import deque
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = os.path.dirname(__file__)
ROOT = os.path.join(HERE, '..', '..')
SRC = os.path.join(ROOT, '.docs', 'mecungmascot')
OUT = os.path.join(ROOT, 'public', 'assets', 'mascot-maze', 'maps')
DATA = os.path.join(ROOT, 'src', 'features', 'mascotmaze', 'mapData.json')
R = 4                      # one cell = 4×4 pixels of the 1672×941 picture
W0, H0 = 1672, 941
START = (258, 190)         # where the mascot stands (the middle of its sand patch), in pixels
DOOR = (1490, 800)         # the end of the path in front of the house door (the stepping stones)
APRON = (1395, 820)        # a point of the sand in front of the house
STARS = 3                  # bonus stars hidden in dead ends

# ---------- the pictures, grouped by difficulty ----------

def pictures():
    fs = sorted(glob.glob(os.path.join(SRC, '*.png')))
    num = lambda f: int(re.search(r'-(\d+)\.png$', f).group(1))
    clock = lambda f: re.search(r'(\d\d_\d\d_\d\d)', os.path.basename(f)).group(1)
    easy = [f for f in fs if 'ChatGPT' not in os.path.basename(f)]
    medium = sorted([f for f in fs if f not in easy and '18_24_49' <= clock(f) <= '18_24_56'], key=lambda f: (clock(f), num(f)))
    hard = sorted([f for f in fs if f not in easy and '18_24_32' <= clock(f) <= '18_24_41'], key=lambda f: (clock(f), num(f)))
    return [(1, easy), (2, medium), (3, hard)]

# ---------- colour tests ----------

def hsv(p):
    return colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)

def path_color(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return 20 <= h * 360 <= 60 and 0.05 <= s <= 0.65 and v >= 0.74 and r >= g >= b

def purple(p, smin):
    h, s, v = hsv(p)
    return 245 <= h * 360 <= 300 and s >= smin and v >= 0.30

# ---------- painting the mascot and the hint over ----------

def mask_of(im, box, test):
    x0, y0, x1, y1 = box
    c = im.crop(box)
    m = Image.new('L', c.size, 0)
    px, mp = c.load(), m.load()
    for y in range(c.size[1]):
        for x in range(c.size[0]):
            if test(px[x, y]): mp[x, y] = 255
    out = Image.new('L', im.size, 0)
    out.paste(m, (x0, y0))
    return out

def components(m, minsize=1):
    w, h = m.size
    px = m.load()
    seen = bytearray(w * h)
    out = []
    for y in range(h):
        for x in range(w):
            if px[x, y] and not seen[y * w + x]:
                stack, cells = [(x, y)], []
                seen[y * w + x] = 1
                while stack:
                    cx, cy = stack.pop()
                    cells.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and px[nx, ny] and not seen[ny * w + nx]:
                            seen[ny * w + nx] = 1
                            stack.append((nx, ny))
                if len(cells) >= minsize: out.append(cells)
    return out

def grow(m, n): return m.filter(ImageFilter.MaxFilter(2 * n + 1))
def shrink(m, n): return m.filter(ImageFilter.MinFilter(2 * n + 1))
def close(m, n): return shrink(grow(m, n), n)

def inpaint(im, hole, usable=None):
    """Fills the hole with colours that flow in from its edges (a blur of the known pixels, repeated inward).
    `usable` limits which pixels may lend their colour (the sand of the patch for the mascot, say)."""
    w, h = im.size
    box = hole.getbbox()
    pad = 70
    box = (max(0, box[0] - pad), max(0, box[1] - pad), min(w, box[2] + pad), min(h, box[3] + pad))
    img, hm = im.crop(box).convert('RGB'), hole.crop(box)
    cw, ch = img.size
    px, hp = img.load(), hm.load()
    todo = {(x, y) for y in range(ch) for x in range(cw) if hp[x, y]}
    known = ImageChops.invert(grow(hm, 2))
    if usable is not None: known = ImageChops.multiply(known, usable.crop(box))
    kp = known.load()
    rad = 6
    while todo:
        k = known
        num = [ImageChops.multiply(b, k).filter(ImageFilter.GaussianBlur(rad)) for b in img.split()]
        den = k.filter(ImageFilter.GaussianBlur(rad))
        npx = [b.load() for b in num]
        dp = den.load()
        done = []
        for (x, y) in todo:
            d = dp[x, y]
            if d >= 18:
                px[x, y] = tuple(min(255, npx[i][x, y] * 255 // d) for i in range(3))
                done.append((x, y))
        if not done:
            rad += 6
            continue
        for q in done:
            todo.discard(q)
            kp[q] = 255
    fill = img.filter(ImageFilter.GaussianBlur(1.2))
    soft = grow(hm, 1).filter(ImageFilter.GaussianBlur(2))
    out = im.convert('RGB').copy()
    out.paste(Image.composite(fill, im.crop(box).convert('RGB'), soft), box[:2])
    return out

def filled(m):
    """A mask with the holes of its pieces filled (a glove outline becomes a glove)."""
    flood = m.copy()
    ImageDraw.floodfill(flood, (0, 0), 128)
    return flood.point(lambda v: 0 if v == 128 else 255)

def sand_mask(im, box):
    return mask_of(im, box, lambda p: path_color(*p))

def paint_over(im):
    """Paints the mascot, its speed lines, the arrow, the dots and the hand over; keeps rocks and flowers.
    The mascot's patch goes on as sand, the rest as grass."""
    box = (110, 70, 480, 340)
    strong = mask_of(im, box, lambda p: purple(p, 0.5))
    pieces = components(grow(strong, 3), 40)
    # the mascot is the biggest piece of strong purple (its outline); everything inside the outline goes with it
    mascot = max(pieces, key=len)
    cb = (100, 60, 500, 350)
    cm = Image.new('L', (cb[2] - cb[0], cb[3] - cb[1]), 0)
    for x, y in mascot: cm.putpixel((x - cb[0], y - cb[1]), 255)
    cm = filled(cm)                                              # the outline and what it holds
    hull = Image.new('L', im.size, 0)
    hull.paste(grow(cm, 7), cb[:2])
    others = Image.new('L', im.size, 0)
    hullp = hull.load()
    # the speed lines, arrow, dots and hand: strongly purple pieces in two zones (the rocks are paler)
    for cells in pieces:
        if cells is mascot: continue
        xs = [c[0] for c in cells]; ys = [c[1] for c in cells]
        cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
        ticks = 110 <= cx <= 235 and 70 <= cy <= 185
        hint = 280 <= cx <= 480 and 210 <= cy <= 340
        if ticks or hint:
            pm = Image.new('L', (cb[2] - cb[0], cb[3] - cb[1]), 0)
            for x, y in cells: pm.putpixel((x - cb[0], y - cb[1]), 255)
            pm = filled(pm)
            ov = Image.new('L', im.size, 0)
            ov.paste(grow(pm, 6), cb[:2])
            others = ImageChops.lighter(others, ov)
    union = ImageChops.lighter(hull, others)
    # the hole goes back to grass, then our own sand patch is drawn where the mascot's was
    grass = mask_of(im, (60, 30, 560, 380), lambda p: 70 <= hsv(p)[0] * 360 <= 140 and hsv(p)[1] >= 0.35 and hsv(p)[2] >= 0.45)
    out = inpaint(im, union, usable=ImageChops.multiply(grass, ImageChops.invert(grow(union, 3))))
    return patch(out, sand_colour(im)), union

PATCH = (254, 194, 114, 76)       # centre and radii of the sand patch the mascot stands on

def sand_colour(im):
    """The colour of the picture's path (the average of its sand-coloured pixels)."""
    l = im.convert('RGB').reduce(8)
    px = [p for p in l.getdata() if path_color(*p) and 28 <= colorsys.rgb_to_hsv(*(c / 255 for c in p))[0] * 360 <= 45 and p[0] > 225]
    return tuple(sum(p[i] for p in px) // len(px) for i in range(3))

def patch(im, sand):
    cx, cy, rx, ry = PATCH
    out = im.convert('RGB')
    rim = tuple(int(c * 0.9) for c in sand)
    mid = tuple(int(c * 0.95) for c in sand)
    for grow_by, colour in ((5, rim), (2, mid), (0, sand)):
        m = Image.new('L', out.size, 0)
        ImageDraw.Draw(m).ellipse((cx - rx - grow_by, cy - ry - grow_by, cx + rx + grow_by, cy + ry + grow_by), fill=255)
        m = m.filter(ImageFilter.GaussianBlur(2.2))
        out.paste(Image.new('RGB', out.size, colour), mask=m)
    # a little light in the middle, as the pictures' patches have
    glow = Image.new('L', out.size, 0)
    ImageDraw.Draw(glow).ellipse((cx - rx * 0.6, cy - ry * 0.6, cx + rx * 0.6, cy + ry * 0.6), fill=60)
    out.paste(Image.new('RGB', out.size, tuple(min(255, c + 10) for c in sand)), mask=glow.filter(ImageFilter.GaussianBlur(26)))
    return out

# ---------- the grid ----------

def grid_of(im):
    l = im.convert('RGB').reduce(R)
    w, h = l.size
    m = Image.new('L', (w, h), 0)
    lp, mp = l.load(), m.load()
    for y in range(h):
        for x in range(w):
            if path_color(*lp[x, y]): mp[x, y] = 255
    return m

def disk(m, c, r):
    ImageDraw.Draw(m).ellipse((c[0] // R - r, c[1] // R - r, c[0] // R + r, c[1] // R + r), fill=255)

def biggest(m):
    parts = components(m)
    keep = max(parts, key=len)
    out = Image.new('L', m.size, 0)
    for x, y in keep: out.putpixel((x, y), 255)
    return out

LINKS = []     # the bands joined to the grid, to be painted on the picture too

def paint_links(im, sand):
    """Paints the joins on the picture: a sand band with a soft darker edge, like the picture's paths."""
    out = im.convert('RGB')
    rim = tuple(int(c * 0.9) for c in sand)
    for width, colour in ((50, rim), (42, sand)):
        m = Image.new('L', out.size, 0)
        d = ImageDraw.Draw(m)
        for a, b in LINKS:
            d.line([(a[0] * R + 2, a[1] * R + 2), (b[0] * R + 2, b[1] * R + 2)], fill=255, width=width)
        out.paste(Image.new('RGB', out.size, colour), mask=m.filter(ImageFilter.GaussianBlur(1.6)))
    return out

def cell_near(cells, w, h, p, reach=14):
    px, py = p[0] // R, p[1] // R
    for r in range(0, reach):
        for y in range(py - r, py + r + 1):
            for x in range(px - r, px + r + 1):
                if 0 <= x < w and 0 <= y < h and cells[y * w + x]: return y * w + x
    return None

def cells_of(m):
    w, h = m.size
    px = m.load()
    cells = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            if px[x, y]: cells[y * w + x] = 1
    return cells

CORE = 2     # the middle of a corridor: the path eroded by this many cells
JOIN = 12    # width (cells) of the band between the mascot's patch and the path, and of the one to the door

def build_grid(clean):
    LINKS.clear()
    m = grid_of(clean)
    m = close(m, 1)
    m = grow(shrink(m, 2), 2)           # an opening: spikes and thin bridges (a flower, a fence post) over the grass walls go
    disk(m, START, 9)                  # the sand patch of the mascot
    w, h = m.size
    # a stretch of corridor can be cut from the rest by a faint seam in the picture (or by the opening above): it is joined at the
    # place where it comes closest to the main path, and only there (the grass walls between corridors must stay walls)
    for _ in range(12):
        parts = sorted(components(m), key=len, reverse=True)
        if len(parts) < 2 or len(parts[1]) < 1500: break
        pm, mm_ = Image.new('L', m.size, 0), Image.new('L', m.size, 0)
        for x, y in parts[1]: pm.putpixel((x, y), 255)
        for x, y in parts[0]: mm_.putpixel((x, y), 255)
        for k in range(1, 10):
            seam = ImageChops.multiply(grow(pm, k), grow(mm_, k))
            if seam.getbbox(): break
        else:
            m = ImageChops.subtract(m, pm)       # a stretch that cannot be joined is no path
            continue
        m = ImageChops.lighter(m, grow(seam, 3))
        print(f'  joined a stretch of {len(parts[1])} cells (gap {2 * k})')
    sx, sy = START[0] // R, START[1] // R
    cx, cy, rx, ry = PATCH
    # the path without the patch: the picture's patch touches the path only by a thin pinch (or not at all), so a wide band joins them
    away = Image.new('L', m.size, 0)
    ImageDraw.Draw(away).ellipse(((cx - rx) // R - 4, (cy - ry) // R - 4, (cx + rx) // R + 4, (cy + ry) // R + 4), fill=255)
    pathonly = ImageChops.subtract(m, away)
    pathonly = biggest(pathonly)
    pp = pathonly.load()
    q = min(((x, y) for y in range(h) for x in range(w) if pp[x, y]), key=lambda c: (c[0] - sx) ** 2 + (c[1] - sy) ** 2)
    ImageDraw.Draw(m).line([(sx, sy), q], fill=255, width=JOIN)
    LINKS.append(((sx, sy), q))
    m = biggest(m)
    # the way to the door: from the farthest-reaching middle of the corridors that the mascot can walk to, a band to the door
    core = cells_of(shrink(m, CORE))
    s = cell_near(core, w, h, START)
    reach = bfs(core, w, h, [s])
    dx, dy = DOOR[0] // R, DOOR[1] // R
    best = min((i for i in range(w * h) if reach[i] >= 0), key=lambda i: (i % w - dx) ** 2 + (i // w - dy) ** 2)
    bx, by = best % w, best // w
    gap = ((bx - dx) ** 2 + (by - dy) ** 2) ** 0.5
    print(f'  the corridors end {gap:.0f} cells from the door')
    d = ImageDraw.Draw(m)
    # by way of the apron's low side, so the band does not cross the lantern and the bushes
    d.line([(bx, by), (APRON[0] // R, APRON[1] // R), (dx, dy)], fill=255, width=9)
    disk(m, DOOR, 6)
    return m

def bfs(cells, w, h, sources):
    dist = [-1] * (w * h)
    q = deque()
    for s in sources:
        dist[s] = 0
        q.append(s)
    while q:
        cur = q.popleft()
        x, y = cur % w, cur // w
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                ni = ny * w + nx
                if cells[ni] and dist[ni] < 0:
                    dist[ni] = dist[cur] + 1
                    q.append(ni)
    return dist

def analyse(m):
    """The length of the way home, the bonus stars in the dead ends, and how many cells of the way are corners."""
    w, h = m.size
    px = m.load()
    cells = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            if px[x, y]: cells[y * w + x] = 1
    # the middle of the corridors: the path eroded a few cells
    core = shrink(m, CORE)
    cp = core.load()
    ccells = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            if cp[x, y]: ccells[y * w + x] = 1
    sx, sy = START[0] // R, START[1] // R
    dx, dy = DOOR[0] // R, DOOR[1] // R
    s = next((y * w + x for r in range(0, 14) for y in range(sy - r, sy + r + 1) for x in range(sx - r, sx + r + 1) if 0 <= x < w and 0 <= y < h and ccells[y * w + x]), None)
    e = next((y * w + x for r in range(0, 14) for y in range(dy - r, dy + r + 1) for x in range(dx - r, dx + r + 1) if 0 <= x < w and 0 <= y < h and ccells[y * w + x]), None)
    ds = bfs(ccells, w, h, [s])
    if ds[e] < 0: raise SystemExit('the door cannot be reached from the start')
    # the way home: walk back from the door
    route = [e]
    while route[-1] != s:
        cur = route[-1]
        x, y = cur % w, cur // w
        route.append(min(((y + b) * w + x + a for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + a < w and 0 <= y + b < h and ds[(y + b) * w + x + a] >= 0), key=lambda i: ds[i]))
    dr = bfs(ccells, w, h, route)
    # dead ends: the cells farthest from the start in their neighbourhood and well away from the way home
    cand = []
    for y in range(8, h - 8):
        for x in range(8, w - 8):
            i = y * w + x
            if not ccells[i] or ds[i] < 0 or dr[i] < 14: continue
            if any(ds[(y + b) * w + x + a] > ds[i] for a in (-1, 0, 1) for b in (-1, 0, 1)): continue
            if all(ds[(y + b) * w + x + a] <= ds[i] for a in range(-8, 9, 2) for b in range(-8, 9, 2) if 0 <= x + a < w and 0 <= y + b < h and ccells[(y + b) * w + x + a]):
                cand.append((dr[i], i))
    cand.sort(reverse=True)
    stars = []
    for depth, i in cand:
        x, y = i % w, i // w
        if all((x - sx2) ** 2 + (y - sy2) ** 2 > 45 ** 2 for sx2, sy2 in stars) and (x - sx) ** 2 + (y - sy) ** 2 > 40 ** 2 and (x - dx) ** 2 + (y - dy) ** 2 > 40 ** 2:
            stars.append((x, y))
        if len(stars) == STARS: break
    return dict(length=len(route), stars=[((x + 0.5) / w, (y + 0.5) / h) for x, y in stars], route=route, w=w, h=h)

def encode(m):
    w, h = m.size
    px = m.load()
    bits = bytearray((w * h + 7) // 8)
    for y in range(h):
        for x in range(w):
            if px[x, y]:
                i = y * w + x
                bits[i >> 3] |= 1 << (i & 7)
    return base64.b64encode(bytes(bits)).decode()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--debug')
    args = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.dirname(DATA), exist_ok=True)
    groups = pictures()
    built = []
    for tier, files in groups:
        part = []
        for f in files:
            print(os.path.basename(f))
            im = Image.open(f).convert('RGB')
            assert im.size == (W0, H0), im.size
            clean, hole = paint_over(im)
            m = build_grid(clean)
            clean = paint_links(clean, sand_colour(im))
            info = analyse(m)
            part.append(dict(tier=tier, file=f, clean=clean, grid=m, info=info))
            print(f'  way home: {info["length"]} cells, stars: {len(info["stars"])}')
        part.sort(key=lambda p: p['info']['length'])
        built += part
    data = {}
    for n, p in enumerate(built, 1):
        m, info = p['grid'], p['info']
        p['clean'].save(os.path.join(OUT, f'map-{n}.webp'), quality=82, method=6)
        p['clean'].resize((W0 // 4, H0 // 4), Image.LANCZOS).save(os.path.join(OUT, f'thumb-{n}.webp'), quality=80, method=6)
        data[str(n)] = dict(
            w=m.size[0], h=m.size[1], bits=encode(m), tier=p['tier'], length=info['length'],
            start=[START[0] / W0, START[1] / H0], door=[DOOR[0] / W0, DOOR[1] / H0],
            stars=[[round(x, 4), round(y, 4)] for x, y in info['stars']],
        )
        if args.debug:
            os.makedirs(args.debug, exist_ok=True)
            dbg = p['clean'].copy()
            ov = Image.new('RGB', dbg.size, (255, 0, 0))
            dbg.paste(ov, mask=m.resize(dbg.size, Image.NEAREST).point(lambda v: 90 if v else 0))
            d = ImageDraw.Draw(dbg)
            pts = [((c % info['w']) * R + 2, (c // info['w']) * R + 2) for c in info['route'][::3]]
            d.line(pts, fill=(0, 0, 255), width=5)
            for sx, sy in info['stars']:
                d.ellipse((sx * W0 - 14, sy * H0 - 14, sx * W0 + 14, sy * H0 + 14), fill=(255, 220, 0), outline=(0, 0, 0), width=3)
            dbg.resize((W0 // 2, H0 // 2)).save(os.path.join(args.debug, f'dbg-{n}.png'))
    with open(DATA, 'w') as fh:
        json.dump(data, fh, separators=(',', ':'))
    print('levels:', [(n, d['tier'], d['length']) for n, d in ((int(k), v) for k, v in data.items())])

if __name__ == '__main__':
    main()
