"""Builds the walkable-path data of the maze maps from the pictures themselves.

Run: python3 scripts/maze/maps.py [--debug DIR]
Maps 1–10 (world 1, .docs/Mê cung/map_new/1) are one picture each: the garden with the maze path drawn, three or four
houses without letters, and a START sign without text. Maps 11 and 12 (the ocean and the castle) are the older pairs in
.docs/Mê cung/map: the empty picture (-N) and the picture with the path, the START sign and the letters on the houses (-N+5).
The path is light sand-coloured, so it is found by colour in the picture with the path, cleaned up (houses and scenery of the
same colour are cut away by the hints below) and kept as a grid of walkable cells, which is what the game moves the letter
on. Output:
  public/assets/maze/maps/map-N.webp      the picture shown in the game (the one with the path)
  public/assets/maze/maps/thumb-N.webp    a small picture for the level list
  src/features/maze/mapData.json          grid, start, START sign and houses (door, plaque) of every map
"""
import argparse, base64, colorsys, glob, json, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = os.path.dirname(__file__)
ROOT = os.path.join(HERE, '..', '..')
SRC = os.path.join(ROOT, '.docs', 'Mê cung', 'map')
SRC_NEW = os.path.join(ROOT, '.docs', 'Mê cung', 'map_new')   # map_new/1 (world 1) and map_new/2 (world 2)
OUT = os.path.join(ROOT, 'public', 'assets', 'maze', 'maps')
DATA = os.path.join(ROOT, 'src', 'features', 'maze', 'mapData.json')
R = 4  # one cell = 4×4 pixels of the 1672×941 picture

# Hints, in pixels of the 1672×941 picture. `start`: a point of the path at the START sign. `houses`: `label` is the centre of
# the painted letter (covered by our own plaque of the same size `plaque`), `door` a point of the path next to the door.
# `cut`: boxes (x0,y0,x1,y1) of scenery of the same colour as the path (a school, a playground...) that is not path.
# `links`: polylines that join pieces of path the picture hides behind leaves (drawn 36 px wide).
# World 1 (maps 1–10): each house is the box of its door, (centre x, top y, bottom y); the START sign is its box.
DOORS = {
    1: [(775, 184, 258), (337, 348, 426), (1432, 544, 620)],
    2: [(620, 198, 258), (1170, 218, 274), (1436, 472, 544)],
    3: [(1317, 216, 282), (450, 280, 350), (1480, 590, 662)],
    4: [(491, 210, 270), (1240, 240, 300), (1467, 552, 624)],
    5: [(496, 208, 266), (1227, 220, 282), (1515, 620, 684)],
    6: [(516, 204, 258), (1267, 208, 264), (296, 462, 522), (1496, 556, 614)],
    7: [(554, 190, 246), (1299, 200, 258), (275, 454, 520), (1496, 514, 580)],
    8: [(439, 210, 268), (1356, 228, 286), (225, 486, 550), (1504, 596, 658)],
    9: [(457, 174, 238), (1400, 198, 256), (182, 468, 536), (1515, 582, 650)],
    10: [(507, 174, 228), (1271, 204, 266), (199, 442, 506), (1511, 524, 584)],
}
SIGNS = {1: (818, 776, 930, 846), 2: (782, 740, 902, 812), 3: (814, 756, 928, 828), 4: (788, 770, 906, 836), 5: (752, 780, 852, 850),
         6: (768, 774, 880, 838), 7: (732, 786, 832, 850), 8: (780, 768, 896, 838), 9: (796, 786, 894, 850), 10: (842, 794, 954, 862)}
LINKS = {6: [[(945, 790), (955, 860), (965, 910)]]}   # polylines that join pieces of path the picture hides behind leaves, per map

# World 1: a curl of sand at the bottom right (maps 4, 7, 9) that stops one strip of grass short of the main path
W1_JOIN = {4: [(1268, 704)], 9: [(1216, 696)]}   # map 7 has the same curl, but the join would run through a flower bed: left as it is

def world1(i):
    """Hints of a world 1 map from the doors and the sign: the plaque above each door, the path ending below it."""
    houses, cut = [], []
    for cx, top, bottom in DOORS[i]:
        houses.append(dict(label=(cx, top - 42), door=(cx, bottom + 28)))
        cut.append((cx - 95, top - 125, cx + 95, bottom - 4))   # the house itself (its walls are the colour of the path)
    x0, y0, x1, y1 = SIGNS[i]
    return dict(new=True, world=1, n=i, start=(x1 + 40, 905), plaque=68, open=1, cut=cut, links=LINKS.get(i, []), houses=houses, sign=SIGNS[i], join_near=W1_JOIN.get(i, []))

# World 2 (maps 13–22, the town square): the same four houses in every picture (the shop, the pink house, the blue house on the
# right, the orange house). `door` is a point of the path at each door; `label` is where the plaque goes, above the door.
W2_HOUSES = [
    dict(label=(340, 215), door=(345, 318)),    # the shop, top left
    dict(label=(843, 105), door=(843, 240)),    # the school, top middle (the plaque goes over the clock)
    dict(label=(1292, 185), door=(1296, 285)),  # the pink house, top right
    dict(label=(1550, 285), door=(1545, 385)),  # the blue house, right
]
W2_CUT = [(0, 0, 1672, 140), (470, 30, 1050, 215), (100, 90, 420, 300), (1210, 120, 1420, 262), (1480, 140, 1672, 382), (0, 380, 400, 650), (1300, 470, 1660, 690), (0, 640, 250, 830), (1400, 690, 1672, 880)]
W2_SIGN = (760, 840, 880, 915)
def world2(i):
    return dict(new=True, world=2, n=i, start=(830, 800), plaque=60, open=1, cut=W2_CUT, links=[], autolink=60, houses=W2_HOUSES, sign=W2_SIGN)

# World 3 (maps 21–30, the forest of tree houses): three houses (the tree house, the pink tree house, the burrow); the START sign is
# at the bottom, in a different place in each picture. The bottom-right burrow is left out: no path reaches it in the pictures.
# The top bridge is brown, not path-coloured, so the path is joined across it with a link.
W3_HOUSES = [
    dict(label=(252, 135), door=(252, 262)),     # the tree house, top left
    dict(label=(1580, 205), door=(1585, 312)),   # the pink tree house, top right
    dict(label=(126, 690), door=(190, 800)),     # the burrow, bottom left
]
W3_CUT = [(0, 40, 370, 250), (1400, 40, 1672, 298), (0, 590, 260, 775), (1400, 690, 1672, 868)]
W3_LINKS = [[(835, 215), (940, 170), (1050, 205)]]
# map 25: the path from the bottom-left burrow ends in a curl just short of the main path: join the two
W3_EXTRA = {5: [[(462, 712), (500, 712), (530, 706)]]}
# ...and the picture is redrawn there with a band of path (polyline, width in pixels), so the join shows
# map 27: the curl of path at the bottom left that stops short of the main path
W3_JOIN = {7: [(336, 772)]}
W3_PAINT = {5: [([(448, 714), (492, 718), (534, 708)], 36)]}
# The START sign of each forest picture: (box, written). Some pictures have START painted on the sign (written=True: we add nothing),
# some have a blank sign (we write the word), and map 8 has no sign at all (the path starts at the bottom edge).
W3_SIGNS = {
    1: ((655, 761, 798, 850), True), 2: ((667, 794, 789, 867), True), 3: ((711, 781, 833, 859), False), 4: ((698, 781, 826, 859), False),
    5: ((683, 779, 811, 862), False), 6: ((698, 779, 833, 862), False), 7: ((691, 801, 817, 866), True), 8: (None, True),
    9: ((753, 800, 878, 880), False), 10: ((767, 808, 900, 863), True),
}
def world3(i):
    box, written = W3_SIGNS[i]
    x = (box[0] + box[2]) // 2 if box else 600
    # the sign stands across the path and cuts it in two: a link under it joins the piece at the bottom edge to the rest
    under = [[(x, 930), (x, box[1] - 30)]] if box else []
    return dict(new=True, world=3, n=i, start=(x, 930), plaque=64, open=1, cut=W3_CUT, links=W3_LINKS + W3_EXTRA.get(i, []) + under, paint=W3_PAINT.get(i), autolink=60, big=True, houses=W3_HOUSES, sign=None if written else box, signbox=box, join_signs=True, join_near=W3_JOIN.get(i, []))

# World 4 (maps 31–40, the ocean): four shell houses on sand islands joined by a sand path in the sea. Each door is (centre x, centre y,
# lowest y) of the house's brown door, found by colour in its corner of the picture and checked by eye. The START text stands above
# the start of the path (maps 4 and 7 have a little wooden dock there).
OCEAN_DOORS = {
    1: [(166, 152, 184), (1216, 206, 230), (160, 678, 712), (1528, 752, 784)],
    2: [(210, 160, 190), (1262, 202, 228), (246, 706, 734), (1424, 720, 792)],
    3: [(456, 170, 196), (1308, 232, 262), (186, 664, 706), (1522, 764, 798)],
    4: [(474, 144, 176), (1232, 168, 196), (202, 576, 656), (1500, 580, 614)],
    5: [(204, 176, 206), (1246, 192, 216), (174, 720, 750), (1514, 754, 790)],
    6: [(168, 150, 174), (1428, 162, 192), (186, 670, 702), (1542, 718, 748)],
    7: [(194, 214, 248), (1534, 256, 282), (164, 658, 696), (1528, 738, 774)],
    8: [(204, 158, 184), (1416, 200, 226), (144, 688, 720), (1532, 734, 764)],
    9: [(156, 216, 240), (166, 426, 458), (1224, 162, 186), (1518, 650, 690)],
    10: [(372, 206, 232), (1218, 186, 216), (210, 731, 765), (1514, 736, 768)],
}

OCEAN_START = {4: (822, 790), 7: (850, 835)}   # the maps with a wooden dock start on it

def world4(i):
    houses, cut = [], []
    for cx, cy, bottom in OCEAN_DOORS[i]:
        houses.append(dict(label=(cx, cy - 62), door=(cx, bottom + 24)))
        cut.append((cx - 80, cy - 135, cx + 80, cy - 22))   # the shell house itself (its cream walls are close to the colour of sand)
    return dict(new=True, world=4, n=i, start=OCEAN_START.get(i, (840, 872)), plaque=64, open=0, erode=0, cut=cut, links=[], autolink=70, big=True, houses=houses, sign_at_start=True, ocean=True, join_all=True, join_min=300, join_gap=70)

# World 5 (maps 41–50, the rainbow kingdom): three or four pink houses on a flower-hedge maze, the big castle at the top is only scenery.
# Each door is (centre x, centre y, lowest y) of the house's red door (found by colour, checked by eye). The pictures have different
# file names, so they are taken in alphabetical order; START is set per map (CASTLE_START) at a sensible exit of the maze, near the
# bottom, since the pictures have no sign.
CASTLE_DOORS = {
    1: [(1439, 176, 190), (411, 215, 230), (1325, 510, 526), (933, 766, 784)],
    2: [(298, 212, 228), (1306, 282, 298), (349, 605, 622), (1504, 651, 668)],
    3: [(472, 233, 248), (1263, 298, 314), (486, 581, 598), (1338, 724, 740)],
    4: [(309, 195, 210), (705, 211, 226), (1306, 215, 230), (1379, 742, 758)],
    5: [(1468, 174, 188), (254, 638, 654), (330, 130, 156), (966, 786, 802)],
    6: [(416, 445, 460), (268, 128, 148), (1326, 200, 222), (402, 680, 700)],
    7: [(1415, 226, 246), (426, 678, 698), (1379, 701, 720), (324, 192, 218)],
    8: [(419, 237, 254), (1358, 264, 280), (1249, 662, 680), (419, 664, 680)],
    9: [(772, 244, 258), (1400, 368, 384), (432, 766, 784), (982, 801, 818)],
    10: [(1201, 252, 270), (452, 708, 726), (1165, 731, 750)],
}
CASTLE_START = {41: (740, 830), 42: (960, 895), 43: (600, 905), 44: (320, 935), 45: (1480, 935), 46: (1175, 745), 47: (840, 935), 48: (820, 935), 49: (940, 915), 50: (800, 935)}
CASTLE_CUT = [(770, 0, 1130, 215), (0, 0, 1672, 120)]    # the castle and the towers at the top
def world5(i):
    houses, cut = [], list(CASTLE_CUT)
    for cx, cy, bottom in CASTLE_DOORS[i]:
        houses.append(dict(label=(cx, cy - 78), door=(cx, bottom + 24)))
        cut.append((cx - 105, cy - 175, cx + 105, bottom - 2))   # the house itself (its walls are the colour of the path)
    return dict(new=True, world=5, n=i, start=CASTLE_START.get(i, (840, 905)), plaque=64, open=0, erode=0, cut=cut, links=[], autolink=70, big=True, houses=houses, sign_at_start=True, castle=True, join_all=True, join_min=300, join_gap=70)

MAPS = {i: world1(i) for i in range(1, 11)}
MAPS.update({10 + n: world2(n) for n in range(1, 11)})
MAPS.update({20 + n: world3(n) for n in range(1, 11)})
MAPS.update({30 + n: world4(n) for n in range(1, 11)})
MAPS.update({40 + n: world5(n) for n in range(1, 11)})

def path_color(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return 24 <= h * 360 <= 56 and 0.10 <= s <= 0.62 and v >= 0.80 and r >= g >= b

def paths(i, cfg):
    """(empty picture or None, picture with the path) of a map."""
    if cfg.get('new'):
        fs = glob.glob(os.path.join(SRC_NEW, str(cfg['world']), '*.png'))
        if cfg.get('castle'):
            return None, sorted(fs)[cfg['n'] - 1]    # world 5: the pictures are named differently, taken in alphabetical order
        if cfg.get('ocean'):
            return None, [f for f in fs if f.endswith(f'OCEAN_MAZE_LEVEL_{cfg["n"]:02d}.png')][0]    # world 4 is named differently
        return None, [f for f in fs if f.endswith(f'-{cfg["n"]}.png')][0]
    n = cfg['old']
    fs = glob.glob(os.path.join(SRC, str(n), '*.png'))
    return [f for f in fs if f.endswith(f'-{n}.png')][0], [f for f in fs if f.endswith(f'-{n + 5}.png')][0]

def grid_of(im):
    l = im.convert('RGB').reduce(R)
    w, h = l.size
    m = Image.new('L', (w, h), 0)
    lp, mp = l.load(), m.load()
    for y in range(h):
        for x in range(w):
            if path_color(*lp[x, y]): mp[x, y] = 255
    return m

def repeat(img, f, n):
    for _ in range(n): img = img.filter(f)
    return img
grow = lambda m, n: repeat(m, ImageFilter.MaxFilter(3), n)
shrink = lambda m, n: repeat(m, ImageFilter.MinFilter(3), n)

def nearest(m, pt, reach=40):
    w, h = m.size
    cx, cy = pt[0] // R, pt[1] // R
    px = m.load()
    best = None
    for y in range(max(0, cy - reach), min(h, cy + reach + 1)):
        for x in range(max(0, cx - reach), min(w, cx + reach + 1)):
            if px[x, y]:
                d = (x - cx) ** 2 + (y - cy) ** 2
                if best is None or d < best[0]: best = (d, x, y)
    return None if best is None else (best[1], best[2])

def component(m, seed):
    w, h = m.size
    px = m.load()
    out = Image.new('L', (w, h), 0)
    op = out.load()
    stack = [seed]
    op[seed] = 255
    while stack:
        x, y = stack.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and px[nx, ny] and not op[nx, ny]:
                op[nx, ny] = 255
                stack.append((nx, ny))
    return out

def pieces_of(m):
    """All connected pieces of a mask, as lists of cells."""
    w, h = m.size
    px = m.load()
    seen = [[False] * w for _ in range(h)]
    out = []
    for y in range(h):
        for x in range(w):
            if px[x, y] and not seen[y][x]:
                stack, cells = [(x, y)], []
                seen[y][x] = True
                while stack:
                    cx, cy = stack.pop()
                    cells.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and px[nx, ny] and not seen[ny][nx]:
                            seen[ny][nx] = True
                            stack.append((nx, ny))
                out.append(cells)
    return out

JOIN_WIDTH = 34   # px: about the width of the picture's paths

def join_stubs(m, cfg):
    """Joins pieces of path the picture draws but leaves a thin strip of grass away from the main path (a curl that stops just
    short, a path cut by a sign): a short band is added to the walkable area and, in `cfg['_auto']`, to be painted on the picture.
    Which pieces: those with their nearest point near one of `join_near` (x, y), or near the START sign box (`signbox`) when
    `join_signs` is set; and only when the gap is small."""
    cfg['_auto'] = []
    near = cfg.get('join_near', [])
    sign = cfg.get('signbox') if cfg.get('join_signs') else None
    if not near and not sign and not cfg.get('join_all'):
        return
    parts = pieces_of(m)
    if len(parts) < 2:
        return
    main = max(parts, key=len)
    mset = main[::3]
    d = ImageDraw.Draw(m)
    for part in parts:
        if part is main or len(part) < cfg.get('join_min', 120):
            continue
        best = None
        for (x, y) in part[::2]:
            for (a, b) in mset[::2]:
                dd = (x - a) ** 2 + (y - b) ** 2
                if best is None or dd < best[0]:
                    best = (dd, (x, y), (a, b))
        gap = best[0] ** 0.5 * R
        if gap > cfg.get('join_gap', 70):
            continue
        px_, py_ = best[1][0] * R, best[1][1] * R
        wanted = any(abs(px_ - nx) < 60 and abs(py_ - ny) < 60 for nx, ny in near)
        if cfg.get('join_all') and not wanted:
            # only a piece that something needs: a house stands on it, or the letter starts on it (a piece with neither leads nowhere)
            spots = [hs['door'] for hs in cfg['houses']] + [cfg['start']]
            wanted = any(abs(x * R - sx) < 90 and abs(y * R - sy) < 90 for (x, y) in part[::3] for sx, sy in spots)
        by_sign = False
        if sign and not wanted:
            x0, y0, x1, y1 = sign
            wanted = by_sign = x0 - 90 <= px_ <= x1 + 90 and y0 - 70 <= py_ <= y1 + 70
        if not wanted:
            continue
        p, q = (best[1][0] * R + R // 2, best[1][1] * R + R // 2), (best[2][0] * R + R // 2, best[2][1] * R + R // 2)
        d.line([(p[0] // R, p[1] // R), (q[0] // R, q[1] // R)], fill=255, width=JOIN_WIDTH // R)
        # a path cut by the sign is joined for walking only: the sign stands in front of it, so nothing is painted over the sign
        # (the ocean and castle pictures are joined for walking only: there the path really is continuous behind a palm, a rock or a hedge)
        if not by_sign and not cfg.get('ocean') and not cfg.get('castle'):
            cfg['_auto'].append(([p, q], JOIN_WIDTH))
        print(f'  joined a piece of {len(part)} cells, gap {int(gap)}px, at {p}')

def biggest(m):
    """Only the biggest connected piece of a mask."""
    w, h = m.size
    px = m.load()
    seen = [[False] * w for _ in range(h)]
    best = None
    for y in range(h):
        for x in range(w):
            if px[x, y] and not seen[y][x]:
                stack, cells = [(x, y)], []
                seen[y][x] = True
                while stack:
                    cx, cy = stack.pop()
                    cells.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and px[nx, ny] and not seen[ny][nx]:
                            seen[ny][nx] = True
                            stack.append((nx, ny))
                if best is None or len(cells) > len(best):
                    best = cells
    out = Image.new('L', (w, h), 0)
    op = out.load()
    for x, y in best or []:
        op[x, y] = 255
    return out

def paint_links(im, cfg):
    """Redraws the gaps the walking links cross, so the path looks joined too: a sand band with a soft darker rim, the colours
    taken from the picture's own path. `paint` is a list of (polyline, width) in picture pixels."""
    paint = (cfg.get('paint') or []) + (cfg.get('_auto') or [])
    if not paint:
        return im
    im = im.convert('RGB')
    W, H = im.size
    path = grid_of(im).resize((W, H), Image.NEAREST)     # where the picture already has path
    rim = Image.new('L', (W, H), 0)
    sand = Image.new('L', (W, H), 0)
    dr, ds = ImageDraw.Draw(rim), ImageDraw.Draw(sand)
    for line, width in paint:
        pts = [tuple(p) for p in line]
        for d, w in ((dr, width + 12), (ds, width)):
            d.line(pts, fill=255, width=w, joint='curve')
            for x, y in pts:
                d.ellipse((x - w // 2, y - w // 2, x + w // 2, y + w // 2), fill=255)
    # the rim only where there is grass (inside the path it would draw a line across it)
    rim = ImageChops.multiply(rim, ImageChops.invert(grow(path, 3)))
    rim = rim.filter(ImageFilter.GaussianBlur(1.1)).point(lambda v: min(255, int(v * 1.6)))
    sand = sand.filter(ImageFilter.GaussianBlur(1.4)).point(lambda v: 255 if v > 170 else int(v * 255 / 170))
    # the colours of the picture's path: the sand in the middle, the darker edge
    px = im.load()
    pp = path.load()
    cs = [px[x, y] for y in range(0, H, 6) for x in range(0, W, 6) if pp[x, y] > 0]
    mid = tuple(sorted(c[k] for c in cs)[len(cs) // 2] for k in range(3)) if cs else (254, 229, 150)
    edge = (int(mid[0] * 0.95), int(mid[1] * 0.74), int(mid[2] * 0.55))   # the picture's path edge is a darker orange, not grey
    out = im.copy()
    out.paste(Image.new('RGB', (W, H), edge), (0, 0), rim)
    out.paste(Image.new('RGB', (W, H), mid), (0, 0), sand)
    return out

def build(i, cfg, full=False):
    blank, lab = paths(i, cfg)
    labim = Image.open(lab)
    m = grid_of(labim)
    w, h = m.size
    d = ImageDraw.Draw(m)
    for x0, y0, x1, y1 in cfg['cut']:
        d.rectangle((x0 // R, y0 // R, x1 // R, y1 // R), fill=0)
    # the house bodies: a circle around the painted letter, as far as the door
    for hs in cfg['houses']:
        if 'body' not in hs:
            continue
        lx, ly = hs['label'][0] // R, hs['label'][1] // R
        r = hs['body'] // R
        d.ellipse((lx - r, ly - r, lx + r, ly + r), fill=0)
    for line in cfg.get('links', []):
        d.line([(x // R, y // R) for x, y in line], fill=255, width=36 // R)
    m = shrink(grow(m, 2), 2)           # closes the holes of flowers and pebbles on the path
    opening = cfg.get('open', 1)
    if opening:
        m = grow(shrink(m, opening), opening)   # removes thin scraps (fence slats, flower stems)
    join_stubs(m, cfg)
    if cfg.get('big'):
        # the sign sits in a different place in every picture and may cut off a bit of path below it: start from the main network
        m = biggest(m)
    start = nearest(m, cfg['start'])
    if start is None: raise SystemExit(f'map {i}: no path near the start')
    m = component(m, start)             # only what can be reached from the START sign
    if cfg.get('autolink'):
        # a door the path does not reach (a gap behind a tree): join it to the nearest piece of path with a short straight link
        d2 = ImageDraw.Draw(m)
        for hs in cfg['houses']:
            if nearest(m, hs['door'], reach=24) is None:
                end = nearest(m, hs['door'], reach=cfg['autolink'])
                if end is not None:
                    d2.line([(hs['door'][0] // R, hs['door'][1] // R), end], fill=255, width=36 // R)
        m = component(m, start)
    if cfg.get('sign_at_start') and not cfg.get('sign'):
        cfg['sign'] = (start[0] * R - 70, start[1] * R - 95, start[0] * R + 70, start[1] * R - 45)
    walk = shrink(m, cfg.get('erode', 1)) if cfg.get('erode', 1) else m   # the letter's centre keeps off the edge of the path
    walk = component(walk, nearest(walk, (start[0] * R, start[1] * R)))
    start = nearest(walk, (start[0] * R, start[1] * R))
    doors = []
    for hs in cfg['houses']:
        pt = nearest(walk, hs['door'], reach=30)
        if pt is None:
            print(f'map {i}: NO PATH near the door {hs["door"]}')
            pt = (hs['door'][0] // R, hs['door'][1] // R)
        doors.append(pt)
    return (labim, blank, walk, start, doors, m) if full else (labim, blank, walk, start, doors)

def lab_path(i, cfg):
    return paths(i, cfg)[1]

def pack(m):
    w, h = m.size
    px = m.load()
    bits = bytearray((w * h + 7) // 8)
    for y in range(h):
        for x in range(w):
            if px[x, y]: bits[(y * w + x) >> 3] |= 1 << ((y * w + x) & 7)
    return base64.b64encode(bytes(bits)).decode()

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--debug')
    args = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    data = {}
    for i, cfg in MAPS.items():
        labim, blank, walk, start, doors = build(i, cfg)
        w, h = walk.size
        shown = paint_links(labim, cfg)
        shown.convert('RGB').resize((1600, 900), Image.LANCZOS).save(os.path.join(OUT, f'map-{i}.webp'), quality=84, method=6)
        Image.open(blank or lab_path(i, cfg)).convert('RGB').resize((480, 270), Image.LANCZOS).save(os.path.join(OUT, f'thumb-{i}.webp'), quality=80, method=6)
        data[str(i)] = dict(
            w=w, h=h, bits=pack(walk),
            start=[round((start[0] + 0.5) / w, 5), round((start[1] + 0.5) / h, 5)],  # the centre of the cell
            plaque=round(cfg['plaque'] / 1672, 4),
            **({'sign': [round((cfg['sign'][0] + cfg['sign'][2]) / 2 / 1672, 4), round((cfg['sign'][1] + cfg['sign'][3]) / 2 / 941, 4), round((cfg['sign'][2] - cfg['sign'][0]) / 1672, 4)]} if cfg.get('sign') else {}),
            houses=[dict(label=[round(hs['label'][0] / 1672, 4), round(hs['label'][1] / 941, 4)], door=[round((dx + 0.5) / w, 5), round((dy + 0.5) / h, 5)]) for hs, (dx, dy) in zip(cfg['houses'], doors)],
        )
        print(i, 'walkable cells', sum(1 for v in walk.get_flattened_data() if v) if hasattr(walk, 'get_flattened_data') else sum(1 for v in walk.getdata() if v), 'start', start, 'doors', doors)
        if args.debug:
            os.makedirs(args.debug, exist_ok=True)
            ov = labim.convert('RGB').reduce(R)
            op, wp = ov.load(), walk.load()
            for y in range(h):
                for x in range(w):
                    if wp[x, y]: op[x, y] = (255, 0, 0)
            dr = ImageDraw.Draw(ov)
            for dx, dy in doors: dr.ellipse((dx - 4, dy - 4, dx + 4, dy + 4), fill=(0, 0, 255))
            dr.ellipse((start[0] - 4, start[1] - 4, start[0] + 4, start[1] + 4), fill=(255, 255, 0))
            ov.resize((836, 470), Image.NEAREST).save(os.path.join(args.debug, f'walk{i}.png'))
    json.dump(data, open(DATA, 'w'), separators=(',', ':'))
    print('wrote', DATA, os.path.getsize(DATA) // 1024, 'KB')
