"""Search the literature for places that cite no source.

    python tools/confirm_literature.py [--engel PATH] [--sample N]

Writes data/manual/literature_matches.csv (read by web/evidence.py) and
docs/literature_check.md. Needs Engel's settlement table (not in the repo) and
sources/corpus/ (git-ignored), so its output is committed. It never changes a
pin or a colour.

Levels
  confirms   our historical form and our modern place, identified together
  supports   a similar form identified with our modern place
  conflicts  our form (same list year) identified with another place; reported
             only, never shown on the map
"""
import argparse
import csv
import os
import random
import re
import sqlite3
import sys
import unicodedata
from collections import defaultdict
from difflib import SequenceMatcher

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
sys.path.insert(0, os.path.join(ROOT, "web"))
from authority_lib import fold          # noqa: E402
import evidence                         # noqa: E402

CORPUS = os.path.join(ROOT, "sources", "corpus")
OUT = os.path.join(ROOT, "data", "manual", "literature_matches.csv")
REPORT = os.path.join(ROOT, "docs", "literature_check.md")

ENGEL_COUNTY = {"Kor": 1, "Var": 2, "Ver": 3, "Zag": 4}
HELLER = [("heller_cris", "heller_comitatus_crisiensis.txt", 1),
          ("heller_zagr", "heller_zagrabiensis_a_l.txt", 4),
          ("heller_zagr", "heller_zagrabiensis_m_z.txt", 4),
          ("heller_var", "heller_varasdinensis_photos.txt", 2)]
OTHER = {
    "pavles_podravina": ["pavles_podravina_monograph.txt"],
    "palosfalvi": ["palosfalvi_noble_elite_koros.txt",
                   "palosfalvi_koros_glossary.txt"],
    "buturac": ["buturac_popis_zupa.txt"],
    "salopek": ["salopek_na_tragu_imena.txt"],
    "adamcek": ["adamcek_agrarni_odnosi.txt"],
    "andric_podgorje": ["podgorje_papuka_i_krndije.txt"],
    "palffy": ["palffy_popis_utvrda_1556.txt"],
    "jaklinovic": ["topografija_vrbovca_i_okolice_do_1400_final.txt"],
    "petric": ["petric_varazdin.txt"],
}
ADJ = {"donji", "donja", "donje", "gornji", "gornja", "gornje", "veliki",
       "velika", "velike", "mali", "mala", "male", "stari", "stara", "novi",
       "nova", "d", "g", "v", "m"}


def plain(s):
    s = unicodedata.normalize("NFKD", s.lower().replace("đ", "dj"))
    return "".join(c for c in s if not unicodedata.combining(c))


def mkey(name):
    """Comparison keys of a modern name: whole, and without Donji/Veliki..."""
    out = set()
    for part in re.split(r"[,;/]", re.sub(r"\([^)]*\)", " ", name or "")):
        words = re.findall(r"[a-z]+", plain(part))
        if words:
            out.add(" ".join(words))
            core = [w for w in words if w not in ADJ]
            if core:
                out.add(" ".join(core))
    return {k for k in out if len(k) > 2}


def hkey(form):
    """Key of a historical form, with Hungarian and Latin spellings levelled."""
    s = fold(form).replace(" ", "")
    for a, b in (("cs", "c"), ("zs", "z"), ("tz", "c"), ("ov", "o"),
                 ("av", "a")):
        s = s.replace(a, b)
    return s


def ourname(p, theirs):
    """Our spelling of the matched place (OCR and Engel's table lose marks)."""
    for part in re.split(r"[,;/]", re.sub(r"\([^)]*\)", " ", p["modern"])):
        if mkey(part) & mkey(theirs):
            return part.strip()
    return theirs


def heads(name):
    """The toponym(s) in a list heading, without 'cum pertinentiis', 'ad X'."""
    n = re.sub(r"\([^)]*\)|\*|\?", " ", name)
    n = re.sub(r"\b(cum pertinentiis|oppidum|castrum|castellum|possessio|"
               r"provincia|plebanus|vterque|uterque)\b", " ", n, flags=re.I)
    out = []
    for part in re.split(r"\s-\s|-(?=[A-Z])|,|\s(?:ad|sub|in|prope|de)\s", n):
        part = part.strip(" -")
        if len(hkey(part)) >= 5:
            out.append(part)
    return out


def sim(a, b):
    return SequenceMatcher(None, a, b).ratio()


def targets():
    con = sqlite3.connect(os.path.join(ROOT, "db", "tax_lists.sqlite"))
    # the search must not see its own earlier results
    saved = evidence._rows
    evidence._rows = lambda n: [] if n == "literature_matches.csv" else saved(n)
    ev, _ = evidence.build_evidence(con)
    out = []
    for aid, canon, modern, county, review in con.execute(
            "SELECT authority_id, canonical_name, modern_place, county_id, "
            "needs_review FROM place_authority WHERE lat IS NOT NULL "
            "AND COALESCE(hide_from_map, 0) = 0"):
        if ev[str(aid)]["b"] not in ("dataset", "name", "hand", "reason"):
            continue
        forms, years = {}, set()
        for pid, name in con.execute(
                "SELECT place_id, historical_name FROM place_crosswalk "
                "WHERE authority_id = ?", (aid,)):
            for h in heads(name):
                forms.setdefault(h, pid)
        years = {y for y, in con.execute(
            "SELECT DISTINCT year FROM v_entries_authority "
            "WHERE authority_id = ?", (aid,))}
        out.append({"aid": aid, "canon": canon, "modern": modern or "",
                    "mk": mkey(modern), "county": county, "review": review,
                    "forms": forms, "years": years})
    return out


def search_engel(path, places):
    with open(path, encoding="cp1250", errors="replace") as fh:
        rows = list(csv.DictReader(fh))
    by_modern = defaultdict(list)
    for r in rows:
        r["county"] = ENGEL_COUNTY.get(plain(r["KOZEPKOR0"])[:3].title())
        if not r["county"]:
            continue
        r["forms"] = [f.strip() for f in re.split(
            r"[,;()]", r["KOZEPKORI"] + "," + r["NEVVALTOZ"]) if f.strip()]
        for k in sorted(mkey(r["MAI_NEV"])):
            by_modern[k].append(r)
    found = []
    for p in places:
        seen = {r["KOD"]: r for k in sorted(p["mk"])
                for r in by_modern.get(k, [])}
        for _, r in sorted(seen.items()):
            best = max(((sim(hkey(a), hkey(b)), a, b, pid)
                        for a, pid in p["forms"].items() for b in r["forms"]
                        if hkey(b)), default=None)
            if not best:
                continue
            score, ours, theirs, pid = best
            if r["county"] != p["county"]:      # Gorica, Brezovica... recur
                continue
            if score == 1 and len(hkey(ours)) >= 5:
                level = "confirms"
            elif score >= 0.78:
                level = "supports"
            else:
                continue
            found.append((p, pid, "engel", f"Engel {r['KOD']}", theirs,
                          ourname(p, r["MAI_NEV"]), level, ours))
    return found


def heller_entries(path):
    """Split an OCR'd volume into entries: each runs chronologically, so a
    falling year (or the closing '(Im.)') starts the next one."""
    with open(path, encoding="utf-8", errors="replace") as fh:
        text = fh.read()
    text = re.sub(r"-\n(?=[a-zšđčćž])", "", text).replace("\n", " ")
    marks = list(re.finditer(r"(?<![\d(.])\b(1[0-9]{3})(?:/\d{2,4})?\s+"
                             r"(?=[A-ZŠĐČŽ(a-z])", text))
    entry, last = [], 0
    for i, m in enumerate(marks):
        end = marks[i + 1].start() if i + 1 < len(marks) else len(text)
        year, seg = int(m.group(1)), text[m.end():end][:400]
        if entry and year < last:
            yield entry
            entry = []
        entry.append((year, seg))
        last = year
        if "(Im.)" in seg:
            yield entry
            entry, last = [], 0
    if entry:
        yield entry


def search_heller(places):
    found, conflicts = [], []
    index = defaultdict(list)
    for p in places:
        for form, pid in p["forms"].items():
            index[hkey(form)[:3]].append((hkey(form), form, pid, p))
    for key, fname, county in HELLER:
        path = os.path.join(CORPUS, fname)
        if not os.path.exists(path):
            continue
        for entry in heller_entries(path):
            moderns, near = [], []
            name = r"[A-ZŠĐČŽ][a-zšđčćž]+(?: [A-ZŠĐČŽ][a-zšđčćž]+)?"
            for year, seg in entry:
                if year in (1910, 1973):      # "1973 Vagovina (Im.)"
                    m = re.match(rf"({name})(?= ?[(;,.])", seg)
                    if m:
                        moderns.append(m.group(1))
                for g in re.findall(rf"Gegend ({name}(?: ?/ ?{name})?)", seg):
                    near += [x.strip() for x in g.split("/")]
            mk = {k for m in moderns + near for k in mkey(m)}
            if not mk:
                continue
            for year, seg in entry:
                # only forms Heller takes from the tax lists themselves
                ref = re.search(r"\((?:Popisi|ibid\.?)\s*(\d+)", seg)
                if not (1495 <= year <= 1600 and ref):
                    continue
                for word in re.findall(r"[A-ZŠĐČŽ][a-zšđčćž]{4,}", seg[:ref.start()]):
                    w = hkey(word)
                    for h, form, pid, p in index.get(w[:3], []):
                        score = sim(w, h)
                        if score < 0.85:
                            continue
                        exact = [m for m in moderns if mkey(m) & p["mk"]]
                        area = [m for m in near if mkey(m) & p["mk"]]
                        shown = (ourname(p, exact[0]) if exact else
                                 "in the area of " + ourname(p, area[0]) if area else
                                 " / ".join(dict.fromkeys(moderns + near))[:60])
                        item = (p, pid, key, f"Popisi {ref.group(1)}", word,
                                shown, None, form)
                        if p["mk"] & mk:
                            level = ("confirms" if score == 1 and exact
                                     and year in p["years"] else "supports")
                            found.append(item[:6] + (level, form))
                        elif (score == 1 and year in p["years"]
                              and county == p["county"]):
                            conflicts.append(item)
    return found, conflicts


def search_other(places):
    """A source stating 'Form = Modern', 'Form (Modern)' or 'Modern (Form)'."""
    found = []
    for key, files in OTHER.items():
        text = ""
        for f in files:
            path = os.path.join(CORPUS, f)
            if os.path.exists(path):
                with open(path, encoding="utf-8", errors="replace") as fh:
                    text += " " + fh.read()
        text = re.sub(r"\s+", " ", text)
        for p in places:
            modern = re.split(r"[(,]", p["modern"])[0].strip()
            if len(modern) < 4:
                continue
            m = re.escape(modern)
            for form, pid in p["forms"].items():
                if len(form) < 6 or plain(form) == plain(modern):
                    continue
                f = re.escape(form)
                link = r"\s*(?:\(|=|,?\s(?:danas(?:nj\w+)?|today|now)\s)\s*"
                if re.search(rf"\b{f}\b{link}{m}\b|\b{m}\b{link}{f}\b", text):
                    found.append((p, pid, key, "", form, modern, "confirms",
                                  form))
    return found


def report(places, found, conflicts):
    hit = {x[0]["aid"] for x in found}
    lines = ["# Literature check of places that cite no source", "",
             "Written by `tools/confirm_literature.py`; nothing here changes a "
             "pin or a colour.", "",
             f"- Places searched: {len(places)}",
             f"- With a confirming source: "
             f"{len({x[0]['aid'] for x in found if x[6] == 'confirms'})}",
             f"- With support only: "
             f"{len(hit - {x[0]['aid'] for x in found if x[6] == 'confirms'})}",
             f"- Nothing found: {len(places) - len(hit)}", "",
             "## Possible conflicts",
             "",
             "Heller gives the same form, in a list year of ours, with another "
             "place. OCR of the two-column pages can attach the wrong modern "
             "name, so check each against the book.", "",
             "| Place | Our pin | Heller's form | Heller's place | Ref |",
             "|---|---|---|---|---|"]
    seen = set()
    for p, _, key, loc, theirs, modern, *_ in conflicts:
        if p["aid"] in hit or p["aid"] in seen:
            continue
        # Hagan for Haganj, Cernomerec for Črnomerec: OCR, not a conflict
        if any(sim(a, b) >= 0.75 for a in p["mk"]
               for part in modern.split("/") for b in mkey(part)):
            continue
        seen.add(p["aid"])
        lines.append(f"| {p['canon']} | {p['modern']} | {theirs} | {modern} "
                     f"| {key.split('_')[1].title()}., {loc} |")
    left = [p for p in places if p["aid"] not in hit and not p["review"]]
    lines += ["", f"## Green places with nothing found ({len(left)})", ""]
    county = {1: "Križevci", 2: "Varaždin", 3: "Virovitica", 4: "Zagreb"}
    for c in sorted(county):
        names = sorted(f"{p['canon']} = {p['modern']}" for p in left
                       if p["county"] == c)
        lines += [f"### {county[c]} ({len(names)})", "", "; ".join(names), ""]
    with open(REPORT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write("\n".join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--engel", default=os.path.join(
        os.path.expanduser("~"), "Desktop", "engel.csv"))
    ap.add_argument("--sample", type=int, default=0,
                    help="print N random matches per source for checking")
    args = ap.parse_args()
    if not os.path.exists(args.engel) or not os.path.isdir(CORPUS):
        raise SystemExit("needs Engel's table and sources/corpus/")
    places = targets()
    found = search_engel(args.engel, places)
    heller, conflicts = search_heller(places)
    found += heller + search_other(places)

    # one line per place and source: the strongest
    best = {}
    for x in found:
        k = (x[0]["aid"], x[2])
        if k not in best or (x[6] == "confirms" and best[k][6] != "confirms"):
            best[k] = x
    found = [best[k] for k in sorted(best)]
    with open(OUT, "w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["place_id", "source_key", "locator", "attested_form",
                    "modern", "level"])
        w.writerows([pid, key, loc, form, modern, level]
                    for _, pid, key, loc, form, modern, level, _ in found)
    report(places, found, conflicts)

    by = defaultdict(list)
    for x in found:
        by[(x[2], x[6])].append(x)
    print(f"searched {len(places)} places; {len(found)} matches for "
          f"{len({x[0]['aid'] for x in found})}")
    for k in sorted(by):
        print(f"  {k[0]:18} {k[1]:9} {len(by[k])}")
        random.seed(1)
        for x in random.sample(by[k], min(args.sample, len(by[k]))):
            print(f"      {x[7]} = {x[0]['modern']}  <- {x[4]} = {x[5]} {x[3]}")


if __name__ == "__main__":
    main()
