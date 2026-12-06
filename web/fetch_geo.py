"""Fetch + simplify map context geometry, cached to web/geo.json.

County borders come from OSM Nominatim (polygon_geojson); rivers (Sava, Drava,
Mura, Kupa) from the Overpass API. Geometry is simplified (Douglas-Peucker) so
it inlines small, keeping web/map.html self-contained. Network step, run
rarely; skips work if web/geo.json already exists (use --force to refetch).

Stdlib only. Polite: 1 req/s, descriptive User-Agent.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "geo.json")
UA = {"User-Agent": "populus-early-modern-croatia/1.0 (historical GIS)"}
BBOX = (45.0, 15.0, 47.0, 18.35)          # S, W, N, E
# The whole area the map can show (S, W, N, E): js/map.js never lets the view
# leave it, and web/fetch_terrain.py's EXTENT covers the same box. Modern
# county and country borders and the rivers are kept for all of it, as lines
# cut at its edge (plus a small margin, so they run off the map, not stop).
WORLD = (44.2, 13.0, 47.5, 20.4)
MARGIN = 0.1

# Every Croatian county, drawn as modern context lines (thin)...
ALL_COUNTIES = [
    "Grad Zagreb", "Zagrebačka županija", "Krapinsko-zagorska županija",
    "Sisačko-moslavačka županija", "Karlovačka županija",
    "Varaždinska županija", "Koprivničko-križevačka županija",
    "Bjelovarsko-bilogorska županija", "Primorsko-goranska županija",
    "Ličko-senjska županija", "Virovitičko-podravska županija",
    "Požeško-slavonska županija", "Brodsko-posavska županija",
    "Zadarska županija", "Osječko-baranjska županija",
    "Šibensko-kninska županija", "Vukovarsko-srijemska županija",
    "Splitsko-dalmatinska županija", "Istarska županija",
    "Dubrovačko-neretvanska županija", "Međimurska županija",
]
# ...and the countries in the map's area (thicker lines).
COUNTRIES = ["Croatia", "Slovenia", "Hungary", "Bosnia and Herzegovina",
             "Serbia", "Austria", "Italy"]
EPS = 0.006                                # simplify tolerance (~0.6 km)

COUNTIES = [
    "Grad Zagreb", "Zagrebačka županija", "Krapinsko-zagorska županija",
    "Sisačko-moslavačka županija", "Karlovačka županija",
    "Varaždinska županija", "Koprivničko-križevačka županija",
    "Bjelovarsko-bilogorska županija", "Virovitičko-podravska županija",
    # Drawn for context; js/map.js does not let these expand the initial frame.
    "Međimurska županija", "Požeško-slavonska županija",
]


def get(url, data=None, timeout=90):
    req = urllib.request.Request(url, data=data, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def overpass(ql, timeout=180):
    """Run an Overpass query, retrying on gateway timeout / rate limit."""
    data = urllib.parse.urlencode({"data": ql}).encode()
    url = "https://overpass-api.de/api/interpreter"
    for attempt in range(4):
        try:
            return get(url, data=data, timeout=timeout)
        except urllib.error.HTTPError as e:
            if e.code in (429, 502, 503, 504) and attempt < 3:
                wait = 8 * (attempt + 1)
                print(f"  overpass {e.code}, retrying in {wait}s…",
                      file=sys.stderr)
                time.sleep(wait)
                continue
            raise


def _perp(p, a, b):
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return ((x - x1) ** 2 + (y - y1) ** 2) ** .5
    t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)
    t = max(0, min(1, t))
    return ((x - (x1 + t * dx)) ** 2 + (y - (y1 + t * dy)) ** 2) ** .5


def dp(pts, eps=EPS):
    if len(pts) < 3:
        return pts
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = _perp(pts[i], pts[0], pts[-1])
        if d > dmax:
            dmax, idx = d, i
    if dmax > eps:
        return dp(pts[:idx + 1], eps)[:-1] + dp(pts[idx:], eps)
    return [pts[0], pts[-1]]


def rings_from_geojson(geom):
    """Outer rings only, as lists of [lon,lat], simplified."""
    polys = (geom["coordinates"] if geom["type"] == "MultiPolygon"
             else [geom["coordinates"]])
    out = []
    for poly in polys:
        ring = [[round(x, 5), round(y, 5)] for x, y in poly[0]]
        s = dp(ring)
        if len(s) >= 4:
            out.append(s)
    return out


def clip_lines(rings, box=None, margin=MARGIN):
    """Cut closed rings / lines to the box: keep each run of points inside it,
    with one point beyond either end, so a line crosses the edge cleanly."""
    s, w, n, e = box or WORLD
    s, w, n, e = s - margin, w - margin, n + margin, e + margin
    inside = lambda q: w <= q[0] <= e and s <= q[1] <= n
    out = []
    for ring in rings:
        run = []
        for i, q in enumerate(ring):
            if inside(q):
                if not run and i > 0:
                    run.append(ring[i - 1])
                run.append(q)
            elif run:
                run.append(q)
                out.append(run)
                run = []
        if run:
            out.append(run)
    return [dp(r) for r in out if len(r) >= 2]


def nominatim_lines(params):
    q = urllib.parse.urlencode({**params, "format": "json", "limit": 1,
                                "polygon_geojson": 1,
                                "polygon_threshold": 0.002})
    d = get(f"https://nominatim.openstreetmap.org/search?{q}")
    geom = d[0]["geojson"]
    polys = (geom["coordinates"] if geom["type"] == "MultiPolygon"
             else [geom["coordinates"]])
    rings = [[[round(x, 5), round(y, 5)] for x, y in poly[0]] for poly in polys]
    return clip_lines(rings)


def fetch_borders():
    """Modern county and country borders over the whole WORLD box."""
    out = {"counties": [], "countries": []}
    for kind, names, extra in (("counties", ALL_COUNTIES, {"countrycodes": "hr"}),
                               ("countries", COUNTRIES, {"featureType": "country"})):
        for name in names:
            q = {"q": name + (", Croatia" if kind == "counties" else ""), **extra}
            try:
                lines = nominatim_lines(q)
                if lines:
                    out[kind].append({"name": name, "lines": lines})
                print(f"  {kind[:-1]} {name}: {sum(len(l) for l in lines)} pts")
            except Exception as ex:
                print(f"  ! {name}: {type(ex).__name__} {ex}", file=sys.stderr)
            time.sleep(1.1)
    return out


def fetch_counties():
    counties = []
    for name in COUNTIES:
        q = urllib.parse.urlencode({"q": f"{name}, Croatia", "format": "json",
                                    "limit": 1, "polygon_geojson": 1,
                                    "countrycodes": "hr"})
        try:
            d = get(f"https://nominatim.openstreetmap.org/search?{q}")
            geom = d[0]["geojson"]
            rings = rings_from_geojson(geom)
            counties.append({"name": name, "rings": rings})
            print(f"  county {name}: {sum(len(r) for r in rings)} pts")
        except Exception as e:
            print(f"  ! {name}: {type(e).__name__} {e}", file=sys.stderr)
        time.sleep(1.1)
    return counties


def _river_kind(name):
    """Classify an OSM river name, or None to skip."""
    n = (name or "").strip().lower()
    if not n or n.startswith("stara drava"):
        return None
    if n.startswith("sava"):
        return "Sava"
    # Drava / Dráva (and bilingual "Drava / Dráva") on different ways
    if (n.startswith("drava") or n.startswith("dráva")
            or " drava" in n or " dráva" in n):
        return "Drava"
    # Mura / Mur (de)
    if n.startswith("mura") or n == "mur" or n.startswith("mur "):
        return "Mura"
    # Kupa (hr) / Kolpa (sl)
    if n.startswith("kupa") or n.startswith("kolpa"):
        return "Kupa"
    return None


# Overpass name regex → canonical label. Each result is re-checked by _river_kind.
RIVER_QUERIES = (
    ("Sava", "^Sava"),
    ("Drava", "Drava|Dráva"),
    ("Mura", "^Mura|^Mur$|^Mur "),
    ("Kupa", "Kupa|Kolpa"),
)


def fetch_rivers():
    s, w, n, e = WORLD
    rivers = {label: [] for label, _ in RIVER_QUERIES}
    for label, pattern in RIVER_QUERIES:
        ql = (f'[out:json][timeout:120];'
              f'way["waterway"="river"]["name"~"{pattern}",i]'
              f'({s},{w},{n},{e});out geom;')
        d = overpass(ql)
        for elem in d.get("elements", []):
            nm = elem.get("tags", {}).get("name", "")
            kind = _river_kind(nm)
            g = elem.get("geometry")
            if kind and g:
                line = [[round(p["lon"], 5), round(p["lat"], 5)] for p in g]
                rivers[kind].extend(clip_lines([line]))
        print(f"  river {label}: {len(rivers[label])} segments")
        time.sleep(1.5)
    order = ["Drava", "Mura", "Sava", "Kupa"]
    return [{"name": k, "lines": rivers[k]} for k in order if rivers.get(k)]


def fetch_coast():
    """The sea coastline (OSM natural=coastline) inside WORLD: the country
    borders run out into territorial waters, so they do not show it."""
    s, w, n, e = WORLD
    d = overpass(f'[out:json][timeout:120];way["natural"="coastline"]'
                 f'({s},{w},{n},{e});out geom;')
    lines = []
    for elem in d.get("elements", []):
        g = elem.get("geometry")
        if g:
            lines.extend(clip_lines([[[round(p["lon"], 5), round(p["lat"], 5)]
                                      for p in g]], margin=0.02))
    def tiny(l):   # a closed islet under ~1 km across: not visible
        xs, ys = [q[0] for q in l], [q[1] for q in l]
        return l[0] == l[-1] and max(max(xs) - min(xs), max(ys) - min(ys)) < 0.01
    lines = [l for l in lines if not tiny(l)]
    print(f"  coast: {len(lines)} lines, {sum(len(l) for l in lines)} pts")
    return lines


def main():
    if "--coast" in sys.argv:
        with open(OUT, encoding="utf-8") as fh:
            geo = json.load(fh)
        geo["coast"] = fetch_coast()
        with open(OUT, "w", encoding="utf-8") as fh:
            json.dump(geo, fh, ensure_ascii=False, separators=(",", ":"))
        print(f"wrote {OUT} ({os.path.getsize(OUT)//1024} KB)")
        return
    if "--borders" in sys.argv:
        # add modern borders and rivers over WORLD to the existing file; the
        # framing counties ("counties") stay as they are
        with open(OUT, encoding="utf-8") as fh:
            geo = json.load(fh)
        if "--rivers-only" not in sys.argv:
            geo["borders"] = fetch_borders()
            with open(OUT, "w", encoding="utf-8") as fh:   # save before rivers
                json.dump(geo, fh, ensure_ascii=False, separators=(",", ":"))
        geo["rivers"] = fetch_rivers()
        with open(OUT, "w", encoding="utf-8") as fh:
            json.dump(geo, fh, ensure_ascii=False, separators=(",", ":"))
        print(f"wrote {OUT} ({os.path.getsize(OUT)//1024} KB)")
        return
    if os.path.exists(OUT) and "--force" not in sys.argv:
        print(f"{OUT} exists; use --force to refetch"); return
    geo = {"counties": fetch_counties(), "rivers": fetch_rivers()}
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(geo, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"wrote {OUT} ({os.path.getsize(OUT)//1024} KB)")


if __name__ == "__main__":
    main()
