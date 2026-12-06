"""Fetch + simplify map context geometry, cached to web/geo.json.

County borders come from OSM Nominatim (polygon_geojson); rivers (Sava, Drava,
Mura, Kupa) from the Overpass API. Geometry is simplified (Douglas-Peucker) so
it inlines small, keeping web/map.html self-contained. Network step, run
rarely; skips work if web/geo.json already exists (use --force to refetch).

Stdlib only. Polite: 1 req/s, descriptive User-Agent.
"""
import json
import re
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


OVERPASS = ("https://overpass-api.de/api/interpreter",
            "https://overpass.private.coffee/api/interpreter",
            "https://maps.mail.ru/osm/tools/overpass/api/interpreter")


def overpass(ql, timeout=180):
    """Run an Overpass query, moving to the next server on gateway timeout /
    rate limit, and round again after a pause."""
    data = urllib.parse.urlencode({"data": ql}).encode()
    for attempt in range(3):
        for url in OVERPASS:
            try:
                return get(url, data=data, timeout=timeout)
            except (urllib.error.HTTPError, urllib.error.URLError,
                    TimeoutError, ValueError) as e:
                print(f"  {url.split('/')[2]}: {getattr(e, 'code', e)}",
                      file=sys.stderr)
        time.sleep(10 * (attempt + 1))
    raise SystemExit("all Overpass servers failed")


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


# Rivers drawn on the map: label, regex on the OSM name (case ignored,
# matched at the start), and whether it is a minor river (drawn thinner).
RIVERS = (
    ("Drava", r"(drava|dráva)\b|.* (drava|dráva)\b", False),
    ("Mura", r"(mura|mur)\b", False),
    ("Sava", r"sava\b", False),
    ("Kupa", r"(kupa|kolpa)\b", False),
    ("Danube", r"(dunav|duna|donau|dunaj)\b", False),
    ("Tisza", r"(tisza|tisa|тиса)\b", False),
    ("Una", r"una\b", False),
    ("Vrbas", r"(vrbas|врбас)\b", False),
    ("Bosna", r"(bosna|босна)\b", False),
    ("Drina", r"(drina|дрина)\b", False),
    ("Rába", r"(rába|raab)\b", False),
    ("Korana", r"korana\b", True),
    ("Mrežnica", r"mrežnica\b", True),
    ("Dobra", r"dobra\b", True),
    ("Glina", r"glina\b", True),
    ("Krapina", r"krapina\b", True),
    ("Sutla", r"(sutla|sotla)\b", True),
    ("Bednja", r"bednja\b", True),
    ("Lonja", r"lonja\b", True),
    ("Česma", r"česma\b", True),
    ("Glogovnica", r"glogovnica\b", True),
    ("Ilova", r"ilova\b", True),
    ("Pakra", r"pakra\b", True),
    ("Orljava", r"orljava\b", True),
    ("Vuka", r"vuka\b", True),
    ("Bosut", r"(bosut|босут)\b", True),
    ("Savinja", r"savinja\b", True),
    ("Krka", r"krka\b", True),
    ("Ljubljanica", r"ljubljanica\b", True),
    ("Zala", r"zala\b", True),
)


def _river_kind(name):
    """The RIVERS label an OSM river name belongs to, or None to skip."""
    n = (name or "").strip().lower()
    if not n or n.startswith("stara "):
        return None
    for label, pattern, _ in RIVERS:
        if re.match(pattern, n):
            return label
    return None


def fetch_rivers():
    """One Overpass query per river (lighter than one big query)."""
    s, w, n, e = WORLD
    out = []
    for label, pattern, minor in RIVERS:
        ql = (f'[out:json][timeout:180];'
              f'way["waterway"="river"]["name"~"^({pattern.replace(chr(92) + "b", "")})",i]'
              f'({s},{w},{n},{e});out geom;')
        d = overpass(ql)
        lines = []
        for elem in d.get("elements", []):
            if _river_kind(elem.get("tags", {}).get("name", "")) != label:
                continue
            g = elem.get("geometry")
            if g:
                lines.extend(clip_lines([[[round(p["lon"], 5), round(p["lat"], 5)]
                                          for p in g]]))
        print(f"  river {label}: {len(lines)} segments")
        if lines:
            out.append({"name": label, "lines": lines,
                        **({"minor": 1} if minor else {})})
        time.sleep(1.5)
    if len(out) < len(RIVERS) // 2:
        raise SystemExit("too few rivers found; geo.json left as it was")
    return out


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
