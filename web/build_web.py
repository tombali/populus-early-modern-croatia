"""Build the web visualization (web/index.html).

Queries db/tax_lists.sqlite, computes per-place map positions + confidence
tiers, per-year tax burden, and county trends, then inlines the data as JSON
into web/template.html. Application logic lives in web/js/map.js (committed).
Output is dependency-free: no external tiles, fonts or network calls beyond
the sibling js/map.js script. Stdlib only.
"""
import csv  # noqa: F401  (kept for parity; not required)
import json
import math
import os
import re
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from evidence import build_evidence  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "db", "tax_lists.sqlite")
TEMPLATE = os.path.join(ROOT, "web", "template.html")
OUT = os.path.join(ROOT, "web", "map.html")
CHARTS_TEMPLATE = os.path.join(ROOT, "web", "charts_template.html")
CHARTS_OUT = os.path.join(ROOT, "web", "charts.html")
# the keys js/charts.js reads; the charts page leaves out the map geometry
CHART_KEYS = ("counties", "places", "years", "burden", "trends", "status",
              "statusYears", "holderGroups", "holderTotals", "family",
              "yearNotes", "turnStats", "hearths", "rates", "conc",
              "lorenz")

SKIP_YEARS = (1578, 1675)          # single-row transcription typos
# Lists kept in the database but left off the map (markers, popups and
# trends), each with why: an SQL condition on census_campaigns AS c. The
# year notices in data/manual/year_notes.csv tell the map's readers.
MAP_EXCLUDE = [
    # a second record of a census already on the map (Popisi doc 37 = doc 36,
    # 1517 Varaždin), so nothing is counted twice
    "c.year_note LIKE '%duplikat%'",
    # 1567 Zagreb: hearths listed in 1566 that could not be found in 1567
    # (Popisi doc 67) — not part of the 1567 tax base
    "c.year_note LIKE '1567 nedostaju%'",
    # 1553 Zagreb: the dimnica (hearth tax) list, parallel to the dica list of
    # the same places; the map shows the dica, as in every other year
    "(c.year = 1553 AND c.tax_type = 'dimnica')",
]
EXCLUDED = "(" + " OR ".join(MAP_EXCLUDE) + ")"

# county_id -> short label, modern capital [lat, lon], and categorical colors
# (reference palette slots 1-4; color follows the entity, not its rank).
COUNTIES = {
    4: {"name": "Zagreb",     "cap": [45.8144, 15.9780],
        "light": "#2a78d6", "dark": "#3987e5"},
    1: {"name": "Križevci",   "cap": [46.0246, 16.5460],
        "light": "#eb6834", "dark": "#d95926"},
    2: {"name": "Varaždin",   "cap": [46.3057, 16.3366],
        "light": "#1baf7a", "dark": "#199e70"},
    3: {"name": "Virovitica", "cap": [45.8319, 17.3836],
        "light": "#eda100", "dark": "#c98500"},
}

GOLDEN = math.pi * (3 - math.sqrt(5))   # phyllotaxis angle for fallback spread

# English glosses for the Latin (and a few Croatian) words the lists use for
# why selišta were abandoned. A status gets every gloss whose stem it contains;
# the Latin text itself is always shown too.
STATUS_GLOSSES = [
    (("combust", "cumbust", "spaljen"), "burned"),
    (("desert", "desolat", "deolat"), "deserted"),
    (("mort",), "through deaths"),
    (("pauper",), "impoverished"),
    (("thurc", "turc"), "by the Turks"),
    (("walach",), "by the Vlachs"),
    (("hostes",), "by the enemy"),
    (("gentes", "homines", "marchion"), "by a lord's men"),
    (("pest",), "plague"),
    (("famem",), "famine"),
    (("aque",), "flood"),
    (("depredation",), "plundered"),
    (("libert",), "freed"),
    (("novi",), "new settlers"),
    (("servitor", "curiis"), "given to nobles' servants or manors"),
    (("migration",), "moved to the nobility"),
    (("relaxat",), "relieved of the tax"),
]


def gloss_status(text):
    t = text.lower()
    out = [g for stems, g in STATUS_GLOSSES if any(x in t for x in stems)]
    return ", ".join(dict.fromkeys(out))


# Status view: one category code per cause, in draw-priority order.
# b burned, t Turks / enemy, d deaths, s deserted, x abandoned (no stated cause)
STATUS_CATS = [
    ("b", ("combust", "cumbust", "igne", "spaljen")),
    ("t", ("thurc", "turc", "hostes")),
    ("d", ("mort",)),
    ("s", ("desert", "desolat", "deolat")),
]
NOT_ABANDONED = ("libert", "novi", "pauper")   # freed / new settlers / poor


def status_cats(text, count):
    """Cause codes for one entry, or [] if it is not an abandonment."""
    t = (text or "").lower()
    cats = [c for c, stems in STATUS_CATS if any(x in t for x in stems)]
    if cats:
        return cats
    if t.strip() and t.strip() != "sve" and any(x in t for x in NOT_ABANDONED)             and not count:
        return []
    return ["x"] if (t.strip() and t.strip() != "sve") or count else []


# ---- holders view: who holds the land ----------------------------------------
HOLDER_GROUPS = [
    ("p", "Parish clergy",           "#4e79a7"),
    ("b", "Bishops & archbishops",   "#9c6ade"),
    ("c", "Chapters & provosts",     "#b07aa1"),
    ("m", "Monastic orders",         "#8c6d31"),
    ("k", "Crown",                   "#c0392b"),
    ("o", "Ban & county officials",  "#e0a030"),
    ("t", "Towns",                   "#2a9d8f"),
    ("n", "Titled lords & nobles",   "#6b8e23"),
    ("u", "Other / unspecified",     "#8a8a85"),
]
_HOLDER_RULES = [
    ("b", r"biskup|episcop|archiep|kardinal|sufragan"),
    ("c", r"kaptol|capitul|prepo[sš]t|propos"),
    ("m", r"eremit|priorat|abbat|opat|predijal|samostan|pavlin|fratres|ordo|abbas|claustrum"),
    ("p", r"plebanus|[zž]upnik|litterat|prebend|cantor|kantor|kapelan|capell|presbit|prezbit|organist|lector|altare|hospital"),
    ("k", r"kralj|\brex\b|dicator|regin"),
    ("o", r"banus|\bban\b|vicecomes|judex|iudex|[zž]upan|magister|castellan|ka[sš]telan|prothonot|notarius|juratus|locumtenens|directoris|thezaur|custos"),
    ("t", r"civitas|gradec|oppid|cives|arx"),
    ("n", r"dux|vojvoda|ducissa|palatin|despot|nobiles|nobilis|familiaris|comes|dominus"),
]
_TITLE_NOBLE = r"dominus|domini|domina|dux|magnific|nobil|egregius|comes|reverend|generos|spectabil"


def holder_group(inst, title):
    t = (inst or "").lower()
    if t:
        for code, rx in _HOLDER_RULES:
            if re.search(rx, t):
                return code
        return "u"
    if re.search(_TITLE_NOBLE, (title or "").lower()):
        return "n"
    return "u"


def holder_label(inst, status, first, surname):
    """Short label for who holds an entry: an institution's Latin name if it
    has one in brackets (Župnik (plebanus) -> plebanus), else the person."""
    if inst:
        m = re.search(r"\(([^)]*)\)", inst)
        return m.group(1) if m else re.sub(r"\s*-.*$", "", inst)
    name = " ".join(x for x in (first, surname) if x)
    if status and name:
        return f"{status} {name}"
    return name or status or ""


def build():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    cur = con.cursor()

    # --- authorities: position + confidence tier -------------------------
    auth = list(cur.execute("""
        SELECT pa.authority_id AS id, pa.canonical_name AS name,
               COALESCE(pa.modern_place, '') AS modern, pa.county_id AS county,
               pa.lat AS lat, pa.lon AS lon, pa.needs_review AS review,
               COALESCE(pa.confirmed, 0) AS confirmed,
               MAX(COALESCE(pl.modern_uncertain, 0)) AS uncertain
        FROM place_authority pa
        LEFT JOIN place_crosswalk x ON x.authority_id = pa.authority_id
        LEFT JOIN places pl         ON pl.place_id    = x.place_id
        WHERE COALESCE(pa.hide_from_map, 0) = 0
        GROUP BY pa.authority_id"""))

    # deterministic fallback spread: rank the red authorities within a county
    fallback_rank, fallback_n = {}, {}
    for r in auth:
        if r["lat"] is None:
            fallback_n[r["county"]] = fallback_n.get(r["county"], 0) + 1
    seen = {}
    places = []
    for r in auth:
        cty = r["county"]
        if r["lat"] is not None:
            lat, lon = r["lat"], r["lon"]
            # yellow if flagged, or if the compilers put a "?" on a spelling
            # and no curator has since confirmed the place against the sources
            uncertain = r["uncertain"] and not r["confirmed"]
            tier = 1 if (r["review"] or uncertain) else 0        # yellow / green
        else:
            i = seen.get(cty, 0)
            seen[cty] = i + 1
            n = max(fallback_n.get(cty, 1), 1)
            # tight golden spiral around county capital; ~0.004..0.15 deg radius
            rad = 0.15 * math.sqrt((i + 0.5) / n)
            ang = i * GOLDEN
            clat, clon = COUNTIES[cty]["cap"]
            lat = clat + rad * math.sin(ang)
            lon = clon + rad * math.cos(ang) / math.cos(math.radians(clat))
            tier = 2                                             # red / no geo
        places.append([r["id"], r["name"], r["modern"], cty,
                       round(lat, 5), round(lon, 5), tier])

    # --- per-year burden per authority -----------------------------------
    burden = {}
    for r in cur.execute("""
        SELECT year, authority_id AS id,
               ROUND(SUM(taxable_selista), 1)   AS taxable,
               ROUND(SUM(abandoned_selista), 1) AS abandoned
        FROM v_entries_authority
        WHERE year IS NOT NULL AND authority_id IS NOT NULL
          AND entry_id NOT IN (
              SELECT e.entry_id FROM tax_entries e
              JOIN census_campaigns c ON c.campaign_id = e.campaign_id
              WHERE """ + EXCLUDED + """)
        GROUP BY year, authority_id"""):
        if r["year"] in SKIP_YEARS:
            continue
        burden.setdefault(str(r["year"]), []).append(
            [r["id"], r["taxable"] or 0, r["abandoned"] or 0])

    # --- per-entry detail shown in the popup --------------------------------
    # s: why selišta were abandoned (Latin status, English gloss, count) for
    #    every place-year that records a status;
    # h: who holds the entries, only for places that share their exact
    #    coordinates and tier with another place (the map draws those as one
    #    marker, and the holder tells the entries apart, e.g. estate vs
    #    parish priest).
    spot = {}
    for p in places:
        if p[6] != 2:
            spot.setdefault((p[4], p[5], p[6]), []).append(p[0])
    shared = {i for ids in spot.values() if len(ids) > 1 for i in ids}
    holders, statuses = {}, {}
    status_rows = {}     # (year, authority) -> [count, set of cats]
    for r in cur.execute("""
        SELECT a.year, a.authority_id AS id, f.taxable_selista AS tax,
               f.abandoned_selista AS ab, f.abandoned_status AS st,
               f.institution_canonical AS inst,
               f.family_status_canonical AS fam, f.first_name, f.surname
        FROM v_entries_authority a
        JOIN v_entries_full f ON f.entry_id = a.entry_id
        JOIN tax_entries e ON e.entry_id = a.entry_id
        JOIN census_campaigns c ON c.campaign_id = e.campaign_id
        WHERE a.year IS NOT NULL AND a.authority_id IS NOT NULL
          AND NOT COALESCE(""" + EXCLUDED + """, 0)
        ORDER BY a.source_row"""):
        if r["year"] in SKIP_YEARS:
            continue
        key = (str(r["year"]), str(r["id"]))
        if r["id"] in shared:
            lab = holder_label(r["inst"], r["fam"], r["first_name"], r["surname"])
            if lab:
                h = holders.setdefault(key, {})
                h[lab] = h.get(lab, 0) + (r["tax"] or 0)
        cats = status_cats(r["st"], r["ab"])
        if cats:
            sr = status_rows.setdefault(key, [0, set()])
            sr[0] += r["ab"] or 0
            sr[1].update(cats)
        if (r["st"] or "").strip() and r["st"].strip().lower() != "sve":
            st = statuses.setdefault(key, {})
            st[r["st"]] = st.get(r["st"], 0) + (r["ab"] or 0)
    detail = {}
    spot_of = {i: k for k, ids in spot.items() for i in ids}
    present = {(y, str(e[0])) for y, rows in burden.items() for e in rows}
    for (y, i), h in holders.items():
        # only where another place at the same spot also has entries this year
        if not any((y, str(j)) in present for j in spot[spot_of[int(i)]] if str(j) != i):
            continue
        labs = sorted(h, key=lambda k: -h[k])
        txt = ", ".join(labs[:2]) + (f" +{len(labs) - 2} more" if len(labs) > 2 else "")
        detail.setdefault(y, {}).setdefault(i, {})["h"] = txt
    for (y, i), st in statuses.items():
        detail.setdefault(y, {}).setdefault(i, {})["s"] = [
            [t, gloss_status(t), round(n, 1)] for t, n in st.items()]

    # --- status view: causes of abandonment per place-year --------------------
    order = [c for c, _ in STATUS_CATS] + ["x"]
    status, status_counts = {}, {c: 0 for c in order}
    for (y, i), (n, cs) in sorted(status_rows.items()):
        cs = sorted(cs, key=order.index)
        if len(cs) > 1 and "x" in cs:
            cs.remove("x")        # a stated cause beats "no cause given"
        status.setdefault(y, []).append([int(i), round(n, 1) or None, cs])
        for c in cs:
            status_counts[c] += 1
    status_years = sorted(int(y) for y in status)
    for y in status_years:
        have = {str(e[0]) for e in burden.get(str(y), [])}
        for e in status[str(y)]:   # detail so the popup lists the cause words
            detail.setdefault(str(y), {}).setdefault(str(e[0]), {})
        assert all(str(e[0]) in have for e in status[str(y)]), y

    # --- extra views: holders, family status ---------
    base_from = """
        FROM v_entries_authority a
        JOIN v_entries_full f ON f.entry_id = a.entry_id
        JOIN tax_entries e ON e.entry_id = a.entry_id
        JOIN census_campaigns c ON c.campaign_id = e.campaign_id
        WHERE a.year IS NOT NULL AND a.authority_id IS NOT NULL """
    ok_years = set(burden)
    hold, htot, settle = {}, {}, {}
    n_inst = n_inst_mapped = 0
    for r in cur.execute("""SELECT a.year, a.authority_id AS id,
               COALESCE(f.taxable_selista, 0) AS tax,
               f.institution_canonical AS inst, f.title_canonical AS title,
               a.settlement_type AS st """ + base_from
               + " AND NOT COALESCE(" + EXCLUDED + ", 0)"):
        y = str(r["year"])
        if y not in ok_years:
            continue
        g = holder_group(r["inst"], r["title"])
        if r["inst"]:
            n_inst += 1
            n_inst_mapped += g != "u"
        d = hold.setdefault((y, r["id"]), {})
        d[g] = d.get(g, 0) + r["tax"]
        t = htot.setdefault(y, {})
        t[g] = t.get(g, 0) + r["tax"]
        if r["st"]:
            settle.setdefault(y, {}).setdefault(str(r["id"]), r["st"])
    holders = {}
    for (y, i), d in sorted(hold.items()):
        if set(d) == {"u"}:
            continue          # all "other": the map infers it from the burden
        holders.setdefault(y, []).append(
            [i, ",".join(f"{k}:{round(v, 1):g}" for k, v in d.items())])
    holder_totals = {y: {k: round(v, 1) for k, v in t.items()}
                     for y, t in htot.items()}

    # family status, per year
    family = {}
    for r in cur.execute("""SELECT a.year, f.family_status_canonical AS fs,
               e.inferred AS inf """ + base_from
               + " AND NOT COALESCE(" + EXCLUDED + ", 0)"):
        y = str(r["year"])
        if y not in ok_years:
            continue
        fam = family.setdefault(y, [0, 0, 0, 0, 0])
        fam[0] += 1
        fs = (r["fs"] or "").lower()
        if fs.startswith("relict"):
            fam[1] += 1
        elif fs.startswith("heredes"):
            fam[2] += 1
        elif fs.startswith("orphani"):
            fam[3] += 1
        elif fs:
            fam[4] += 1

    # --- 1553: the dica list beside the dimnica list of the same places ------
    hearths = {}      # authority -> [dica selišta, dimnica hearths]; None = not listed
    for r in cur.execute("""
        SELECT a.authority_id AS id, c.tax_type AS tt,
               SUM(COALESCE(e.taxable_selista, 0)) AS t
        FROM v_entries_authority a
        JOIN tax_entries e ON e.entry_id = a.entry_id
        JOIN census_campaigns c ON c.campaign_id = e.campaign_id
        WHERE c.year = 1553 AND a.authority_id IS NOT NULL
          AND c.tax_type IN ('dica', 'dimnica')
        GROUP BY a.authority_id, c.tax_type"""):
        h = hearths.setdefault(str(r["id"]), [None, None])
        h[0 if r["tt"] == "dica" else 1] = round(r["t"], 1)

    # --- widows, heirs, orphans, and who held a place in the previous list ----
    # dep[year][id] = [selišta held by widows, heirs, orphans, entries of each]
    # hk[(year, id)] = selišta by holder (person or institution)
    dep, hk = {}, {}
    for r in cur.execute("""SELECT a.year, a.authority_id AS id,
               COALESCE(f.taxable_selista, 0) AS tax,
               f.family_status_canonical AS fs, f.person_normalized AS pn,
               f.institution_canonical AS inst """ + base_from
               + " AND NOT COALESCE(" + EXCLUDED + ", 0)"):
        y = str(r["year"])
        if y not in ok_years:
            continue
        fs = (r["fs"] or "").lower()
        k = 0 if fs.startswith("relict") else 1 if fs.startswith("heredes")             else 2 if fs.startswith("orphani") else None
        if k is not None:
            d = dep.setdefault(y, {}).setdefault(str(r["id"]), [0] * 6)
            d[k] += r["tax"]
            d[3 + k] += 1
        who = r["pn"] or r["inst"]
        if who and r["tax"]:
            h = hk.setdefault((y, r["id"]), {})
            h[who] = h.get(who, 0) + r["tax"]
    dep = {y: {i: [round(v, 1) for v in d] for i, d in m.items()}
           for y, m in dep.items()}
    cty_of = {p[0]: p[3] for p in places}
    cty_years = {}
    for y, rows in burden.items():
        for e in rows:
            if e[0] in cty_of:
                cty_years.setdefault(cty_of[e[0]], set()).add(int(y))
    cty_years = {c: sorted(v) for c, v in cty_years.items()}
    # turnover[year][id] = [previous list year of its county, selišta held by
    # someone who also held in that list, selišta with a named holder]; the
    # middle one is None when the place was not in the previous list
    turnover = {}
    for (y, i), h in hk.items():
        ys = cty_years.get(cty_of.get(i), [])
        prev = [v for v in ys if v < int(y)]
        if not prev:
            continue
        py = prev[-1]
        tot = sum(h.values())
        before = hk.get((str(py), i))
        cont = None if before is None else sum(v for w, v in h.items() if w in before)
        turnover.setdefault(y, {})[str(i)] = [
            py, None if cont is None else round(cont, 1), round(tot, 1)]

    # per county and list: how it compares with the county's previous list
    # [previous year, places now, places then, new places, places lost,
    #  places with mostly the same / some changed / mostly new holders,
    #  selišta held by someone who held there before, selišta compared]
    ids_by = {}
    for y, rows in burden.items():
        for e in rows:
            if e[0] in cty_of:
                ids_by.setdefault((int(y), cty_of[e[0]]), set()).add(e[0])
    turn_stats = {}
    for (y, c), cur_ids in sorted(ids_by.items()):
        prev = [v for v in cty_years.get(c, []) if v < y]
        if not prev or (prev[-1], c) not in ids_by:
            continue
        py = prev[-1]
        old = ids_by[(py, c)]
        st = [0, 0, 0]
        cont = tot = 0.0
        for i in cur_ids & old:
            t = turnover.get(str(y), {}).get(str(i))
            if not t or t[1] is None or not t[2]:
                continue
            r = t[1] / t[2]
            st[0 if r >= .67 else 1 if r >= .33 else 2] += 1
            cont += t[1]
            tot += t[2]
        turn_stats.setdefault(str(y), {})[str(c)] = [
            py, len(cur_ids), len(old), len(cur_ids - old), len(old - cur_ids),
            *st, round(cont, 1), round(tot, 1)]

    # --- tax rate (denars per selište; 1 forint = 100 denars) per list and county
    rates, rate_n = {}, {}
    for r in cur.execute("""
        SELECT c.year AS year, e.county_id AS cty,
               COALESCE(e.rate_forint, 0) * 100 + COALESCE(e.rate_denar, 0) AS d,
               COUNT(*) AS n
        FROM tax_entries e JOIN census_campaigns c ON c.campaign_id = e.campaign_id
        WHERE (e.rate_forint IS NOT NULL OR e.rate_denar IS NOT NULL)
          AND c.year IS NOT NULL AND e.county_id IS NOT NULL
          AND NOT COALESCE(""" + EXCLUDED + """, 0)
          AND c.tax_type = 'dica'
        GROUP BY c.year, e.county_id, d"""):
        k = (str(r["year"]), str(r["cty"]))
        if r["n"] > rate_n.get(k, 0):
            rate_n[k] = r["n"]
            rates.setdefault(k[0], {})[k[1]] = r["d"]

    # --- concentration: how the selišta are spread over holders -------------
    cw = {}                     # (year, county or 0) -> {holder: selišta}
    for r in cur.execute("""SELECT a.year, a.authority_id AS id,
               COALESCE(f.taxable_selista, 0) AS tax,
               f.person_normalized AS pn, f.institution_canonical AS inst """
               + base_from + " AND NOT COALESCE(" + EXCLUDED + ", 0)"):
        y = str(r["year"])
        who = r["pn"] or r["inst"]
        c = cty_of.get(r["id"])
        if y not in ok_years or not who or not r["tax"] or c is None:
            continue
        for key in ((y, c), (y, 0)):
            h = cw.setdefault(key, {})
            h[who] = h.get(who, 0) + r["tax"]
    conc, lorenz = {}, {}
    for (y, c), h in sorted(cw.items()):
        v = sorted(h.values())
        n, tot = len(v), sum(v)
        if n < 2 or not tot:
            continue
        top = sum(v[-max(1, math.ceil(n * .1)):]) / tot
        cum, run = [], 0.0
        for x in v:
            run += x
            cum.append(run / tot)
        gini = (n + 1 - 2 * sum(cum)) / n
        conc.setdefault(y, {})[str(c)] = [n, round(top, 4), round(gini, 4)]
        if c == 0:
            lorenz[y] = [0] + [round(cum[max(0, math.ceil(n * k / 20) - 1)], 4)
                               for k in range(1, 21)]

    # --- county trends over time -----------------------------------------
    trends = {}
    for r in cur.execute("""
        SELECT year, county_id AS cty,
               ROUND(SUM(taxable_selista))   AS taxable,
               ROUND(SUM(abandoned_selista)) AS abandoned,
               COUNT(*)                      AS n
        FROM tax_entries e
        JOIN census_campaigns c ON c.campaign_id = e.campaign_id
        WHERE c.year IS NOT NULL AND e.county_id IS NOT NULL
          AND NOT COALESCE(""" + EXCLUDED + """, 0)
        GROUP BY c.year, e.county_id"""):
        if r["year"] in SKIP_YEARS:
            continue
        trends.setdefault(str(r["cty"]), []).append(
            [r["year"], r["taxable"] or 0, r["abandoned"] or 0, r["n"]])

    # --- curator notes shown in the popup (data/manual/map_notes.csv) -------
    notes = {}
    notes_path = os.path.join(ROOT, "data", "manual", "map_notes.csv")
    if os.path.exists(notes_path):
        import csv
        with open(notes_path, encoding="utf-8") as fh:
            for n in csv.DictReader(fh):
                r = cur.execute(
                    "SELECT year, authority_id FROM v_entries_authority "
                    "WHERE source_row = ?", (int(n["source_row"]),)).fetchone()
                if r is None or r["authority_id"] is None:
                    raise SystemExit(f"map_notes.csv: source_row "
                                     f"{n['source_row']} has no entry")
                notes.setdefault(str(r["year"]), {})[str(r["authority_id"])] = n["note"]

    # --- notices for a whole year (data/manual/year_notes.csv) -------------
    year_notes = {}
    yn_path = os.path.join(ROOT, "data", "manual", "year_notes.csv")
    if os.path.exists(yn_path):
        import csv
        with open(yn_path, encoding="utf-8") as fh:
            for n in csv.DictReader(fh):
                if n["year"] not in burden:
                    raise SystemExit(f"year_notes.csv: no map year {n['year']}")
                year_notes[n["year"]] = n["note"]

    evidence, bib = build_evidence(con)     # the popup's "Why here"
    years = sorted({int(y) for y in burden})
    con.close()

    # optional map context geometry (county borders + rivers), if fetched
    geo = {"counties": [], "rivers": []}
    geo_path = os.path.join(ROOT, "web", "geo.json")
    if os.path.exists(geo_path):
        with open(geo_path, encoding="utf-8") as fh:
            geo = json.load(fh)

    tier_counts = [sum(1 for p in places if p[6] == t) for t in (0, 1, 2)]
    data = {
        "counties": {str(k): v for k, v in COUNTIES.items()},
        "places": places,
        "years": years,
        "status": status,
        "statusYears": status_years,
        "statusCounts": status_counts,
        "holderGroups": [list(g) for g in HOLDER_GROUPS],
        "holders": holders,
        "holderTotals": holder_totals,
        "settle": settle,
        "family": family,
        "hearths": hearths,
        "dep": dep,
        "turnover": turnover,
        "turnStats": turn_stats,
        "rates": rates,
        "conc": conc,
        "lorenz": lorenz,
        "countyYears": {str(c): v for c, v in cty_years.items()},
        "burden": burden,
        "trends": trends,
        "tierCounts": tier_counts,
        "notes": notes,
        "detail": detail,
        "evidence": evidence,
        "bib": bib,
        "yearNotes": year_notes,
        "geo": geo,
    }

    with open(TEMPLATE, encoding="utf-8") as fh:
        html = fh.read()
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    html = html.replace("/*__DATA__*/null", payload)
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(html)

    with open(CHARTS_TEMPLATE, encoding="utf-8") as fh:
        chtml = fh.read()
    cpayload = json.dumps({k: data[k] for k in CHART_KEYS},
                          ensure_ascii=False, separators=(",", ":"))
    with open(CHARTS_OUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(chtml.replace("/*__DATA__*/null", cpayload))

    print(f"  places: {len(places)} "
          f"(green {tier_counts[0]}, yellow {tier_counts[1]}, "
          f"red {tier_counts[2]})")
    print(f"  status: {sum(len(v) for v in status.values())} place-years in "
          f"{len(status_years)} years; {status_counts}")
    print(f"  holders: {n_inst_mapped}/{n_inst} institution entries grouped; "
          f"{sum(len(v) for v in holders.values())} non-default place-years")
    print(f"  years: {len(years)} ({years[0]}-{years[-1]})")
    print(f"  wrote {OUT} ({os.path.getsize(OUT) // 1024} KB)")
    print(f"  wrote {CHARTS_OUT} ({os.path.getsize(CHARTS_OUT) // 1024} KB)")


if __name__ == "__main__":
    build()
