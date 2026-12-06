"""Make the map's shaded-relief layer, web/img/terrain.png.

Elevation comes from the public AWS "Terrain Tiles" dataset (Mapzen terrarium
encoding, no account needed): https://registry.opendata.aws/terrain-tiles/.
The tiles are downloaded once into sources/terrain_tiles/ (not in git), then
resampled onto a plain longitude/latitude grid, which is what js/map.js's
equirectangular projection draws, so the image lines up with borders and pins
by its corner coordinates alone (EXTENT, also in js/map.js).

The output is a transparent PNG: shadows are black and sunlit slopes white,
each with an alpha that grows with the slope, so the same image works on the
light and the dark theme. Flat land (the Drava and Sava plains) stays clear.

Network step, run rarely. Needs PyMuPDF (for PNG decoding and encoding).
"""
import math
import os
import sys
import time
import urllib.request

import pymupdf

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(ROOT, "sources", "terrain_tiles")
OUT = os.path.join(HERE, "img", "terrain.png")
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
UA = {"User-Agent": "populus-early-modern-croatia/1.0 (historical GIS)"}

EXTENT = (13.0, 44.2, 20.4, 47.5)   # W, S, E, N — keep in step with js/map.js
Z = 9                               # ~215 m per tile pixel at this latitude
WIDTH = 1500                        # output pixels across EXTENT
EXAGGERATION = 3.0                  # the hills here are low: steepen the light
SMOOTH = 2                          # 3x3 box-blur passes: drop tile noise
AZIMUTH, ALTITUDE = 315.0, 45.0     # light from the north-west, 45° up


def tile_xy(lon, lat, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def fetch_tile(x, y):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, f"{Z}_{x}_{y}.png")
    if not os.path.exists(path):
        req = urllib.request.Request(URL.format(z=Z, x=x, y=y), headers=UA)
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
        with open(path, "wb") as fh:
            fh.write(data)
        time.sleep(0.2)
    pix = pymupdf.Pixmap(path)
    if pix.n != 3 or pix.alpha:
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix, 0)
    s = pix.samples
    w = pix.width
    # terrarium: elevation = R*256 + G + B/256 - 32768 (metres)
    return [[s[(j * w + i) * 3] * 256 + s[(j * w + i) * 3 + 1]
             + s[(j * w + i) * 3 + 2] / 256 - 32768 for i in range(w)]
            for j in range(pix.height)]


def main():
    w_, s_, e_, n_ = EXTENT
    x0, y0 = tile_xy(w_, n_, Z)
    x1, y1 = tile_xy(e_, s_, Z)
    tiles = {}
    for ty in range(int(y0), int(y1) + 1):
        for tx in range(int(x0), int(x1) + 1):
            tiles[(tx, ty)] = fetch_tile(tx, ty)
    print(f"  {len(tiles)} tiles (z{Z})")

    def elev(lon, lat):
        fx, fy = tile_xy(lon, lat, Z)
        px, py = fx * 256, fy * 256
        ix, iy = int(px), int(py)
        ax, ay = px - ix, py - iy

        def at(i, j):
            return tiles[(i // 256, j // 256)][j % 256][i % 256]
        return ((at(ix, iy) * (1 - ax) + at(ix + 1, iy) * ax) * (1 - ay)
                + (at(ix, iy + 1) * (1 - ax) + at(ix + 1, iy + 1) * ax) * ay)

    mid = math.radians((s_ + n_) / 2)
    height = round(WIDTH * (n_ - s_) / ((e_ - w_) * math.cos(mid)))
    dlon, dlat = (e_ - w_) / WIDTH, (n_ - s_) / height
    grid = [[elev(w_ + (i + .5) * dlon, n_ - (j + .5) * dlat)
             for i in range(WIDTH)] for j in range(height)]
    print(f"  resampled to {WIDTH}x{height}")
    for _ in range(SMOOTH):
        g = grid
        grid = [[sum(g[jj][ii] for jj in (max(j - 1, 0), j, min(j + 1, height - 1))
                     for ii in (max(i - 1, 0), i, min(i + 1, WIDTH - 1))) / 9
                 for i in range(WIDTH)] for j in range(height)]

    az = math.radians(360 - AZIMUTH + 90)
    zen = math.radians(90 - ALTITUDE)
    flat = math.cos(zen)
    out = bytearray(WIDTH * height * 4)
    dy_m = dlat * 111320
    for j in range(height):
        lat = n_ - (j + .5) * dlat
        dx_m = dlon * 111320 * math.cos(math.radians(lat))
        jm, jp = max(j - 1, 0), min(j + 1, height - 1)
        for i in range(WIDTH):
            im, ip = max(i - 1, 0), min(i + 1, WIDTH - 1)
            dzdx = (grid[j][ip] - grid[j][im]) / ((ip - im) * dx_m) * EXAGGERATION
            dzdy = (grid[jm][i] - grid[jp][i]) / ((jp - jm) * dy_m) * EXAGGERATION
            slope = math.atan(math.hypot(dzdx, dzdy))
            aspect = math.atan2(dzdy, -dzdx)
            shade = (math.cos(zen) * math.cos(slope)
                     + math.sin(zen) * math.sin(slope) * math.cos(az - aspect))
            d = shade - flat
            k = (j * WIDTH + i) * 4
            if d < 0:                      # shadow: black, up to 60% opaque
                a = min(1.0, -d * 2.5) * 0.6
                out[k:k + 3] = b"\x00\x00\x00"
            else:                          # light: white, fainter
                a = min(1.0, d * 2.5) * 0.35
                out[k:k + 3] = b"\xff\xff\xff"
            out[k + 3] = (int(a * 255) >> 4) << 4   # coarse steps compress well
    pix = pymupdf.Pixmap(pymupdf.csRGB, WIDTH, height, bytes(out), True)
    pix.save(OUT)
    print(f"  wrote {OUT} ({os.path.getsize(OUT) // 1024} KB)")


if __name__ == "__main__":
    sys.exit(main())
