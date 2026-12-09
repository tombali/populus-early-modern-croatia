"""Why each place is where it is: the data behind the popup's "Why here".

The reasons start as working notes in data/manual/geocode_cache.csv (carried
into place_authority.geo_note). tidy() turns a note into reader-facing text;
data/manual/place_evidence.csv replaces it for single places;
data/manual/bibliography.csv turns the names a note cites into full
references; data/manual/literature_matches.csv (tools/confirm_literature.py)
adds sources found to confirm or support a place.

Run directly to print the tidied texts that still look like working notes.
"""
import csv
import hashlib
import os
import re
import sqlite3

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANUAL = os.path.join(ROOT, "data", "manual")

# words that must never reach the public page
INTERNAL = re.compile(
    r"\b(user|korisni\w+|maintainer|FUZZY|sweep|batch|relabel|Nominatim|OSM|"
    r"geocod\w+|cache|auto-match\w*|PDF|OCR)\b|[a-z]+_[a-z0-9_]+", re.I)
# a note still written in Croatian: needs a row in place_evidence.csv
CROATIAN = re.compile(
    r"\b(nestal\w+|vlastelinstv\w+|pribli[zž]no|izravno|odnosno|izme[dđ]u|"
    r"ju[zž]no|sjeverno|isto\w*|ista|danas\w*|drzao|držao|selo|posjed\w*|"
    r"geokodiran|zapis|godine|odgovara|negdje|predij)\b", re.I)
# a geocoder's address string, which identifies nothing
ADDRESS = re.compile(r"županija(, \d{5})?(, Hrvatska)?\s*$")


def _rows(name):
    path = os.path.join(MANUAL, name)
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


# repetitive wording of the working notes, put into plain English
WORDING = [
    (r"(?i)^Area only: list neighbours cluster there \(([^)]*)\); no source names the place",
     r"No source names this place. Its neighbours in the lists lie together (\1), so only the area is known."),
    (r"(?i)^Area only: ", "Only the area is known: "),
    (r"\.? ?Area only(?=;|\.|$)", ". Only the area is known"),
    (r"(?i)^List position: ", "From its position in the lists: "),
    (r"\b[Pp]in(ned)? approx(imately)?\b", "placed approximately"),
    (r"\b[Pp]inned\b", "placed"),
    (r"\b[Pp]in (at|just)\b", r"placed \1"),
    (r"\bat the ([^.;]*?) pin\b", r"at the \1 point"),
    (r"(?<=\. )placed\b", "Placed"),
    (r"[;,.]? *\b[Aa]pprox\.?$", ". The position is approximate"),
    (r"\bapprox\b", "approximately"),
    (r"\bmez\u0151v\u00e1ros\b", "market town"),
    (r"\bnagykeml\u00e9ki\b", "Great Kalnik"), (r"\braholcai\b", "Orahovica"),
    (r"\bver\u0151cei\b", "Virovitica"), (r"\braszinyai\b", "Rasinja"),
    (r"\bkrapinai\b", "Krapina"), (r"\bcs\u00e1sz\u00e1rv\u00e1ri\b", "Cesargrad"),
    (r"\bokicsi\b", "Oki\u0107"), (r"\bdobrakucsai\b", "Dobra Ku\u0107a"),
    (r"\batyinai\b", "Vo\u0107in"), (r"\bmusinai\b", "Musina"),
    (r"\bludbregi\b", "Ludbreg"), (r"\btrakosty\u00e1ni\b", "Trako\u0161\u0107an"),
    (r"\bberstyan\u00f3ci\b", "Br\u0161ljanica"), (r"\bzselini\b", "\u017delin"),
    (r"\bbukovci\b", "Bukovec"),
    (r"\b(uradalom\b|urad\.)", "estate"), (r"\bnob\.", "nobles"),
    (r"\bz\u00e1gr\u00e1bi p\u00fcsp\u00f6k\b", "bishop of Zagreb"),
    (r"\begyh\u00e1zi nemesek\b", "church nobles"),
    (r"\bpl\u00e9b\.", "parish priest"), (r"\bv\u00e1nai perjel\b|\bvr\u00e1nai perjel\b", "prior of Vrana"),
    (r"\btoplicai ap\u00e1t\b", "abbot of Topusko"),
    (r"\bK\u00f6r\u00f6s county\b", "Kri\u017eevci county"),
    (r"\bprov\.? Dombrensis\b", "in the Dubrava province"),
    (r"\bprov\.? Chasmensis\b", "in the \u010cazma province"),
    (r"- \? Gegend\b", "; perhaps in the area of"),
    (r"\bGegend\b", "area of"),
    (r"\bthe c3 entries\b", "the Virovitica county entries"),
    (r"~", "about "), (r" -> ", " to "), (r"= the\b", "matching the"),
    (r"\bthe ((?:[A-Z][\w/]+)(?: [\d/-]+)?) listed\b", r"\1 is listed"),
    (r"\bPavles\b", "Pavle\u0161"), (r"\bPalosfalvi\b", "P\u00e1losfalvi"),
    (r"\bCimin\b", "\u010cimin"), (r"\bAdamcek\b", "Adam\u010dek"),
    (r"'?\b[Mm]it ([^';.]+?) erw[aä]hnt'?", r"mentioned with \1"),
    (r"\b(\w+) \(\1\)", r"\1"),
    (r"; Exact\b", ". Exact"),
    (r" +;", ";"),
    # a leading "Form - " label before the citation it repeats
    (r"^[^:.]{3,60}? - (?=Engel \d|Heller )", ""),
]


def tidy(note, source=""):
    """Reader-facing version of a geocode_cache note ('' if it says nothing)."""
    t = (note or "").strip()
    if not t:
        return ""
    if source == "nominatim" or ADDRESS.search(t):
        # keep only a bracketed remark that cites something
        keep = [b for b in re.findall(r"\[([^\]]*)\]", t)
                if re.search(r"Heller|Engel|Buturac|Pavle|Popisi", b)]
        t = " ".join(keep)
    m = re.search(r"map outlier.*?listed with (.*?)(?:, far from .*?)?\.\s*"
                  r"No source identification", t)
    if m:
        return (f"In the tax list it stands with {m.group(1)}. No source "
                "identifies it, so it is placed among those neighbours.")
    t = re.sub(r"^FUZZY\s*[-—:]\s*", "", t)
    t = re.sub(r"\[map:[^\]]*\]\s*", "", t)
    # who pinned it, and which working pass: not the reader's business
    t = re.sub(r"[;,]?\s*koordinate od korisnika\s*\([^)]*\)", "", t)
    t = re.sub(r"[.;,]?\s*Coordinates from user\s*\([^)]*\)", "", t)
    t = re.sub(r",? with the user's approval", "", t)
    t = re.sub(r"\s*[\(\[][^()\[\]]*\b(user|maintainer|sweep|batch|fix|"
               r"co-location|tiers|relabel|OSM|Nominatim|cache|PDF p)\b"
               r"[^()\[\]]*[\)\]]", "", t, flags=re.I)
    t = re.sub(r"\s*\((was|corrects)\b[^()]*(\([^()]*\))?[^()]*\)", "", t, flags=re.I)
    t = re.sub(r"\s+[-–—]\s*was\b[^.;]*", "", t)
    # history of earlier pins: whole clauses
    parts = re.split(r"(?<=[.;])\s+(?=[A-ZŠĐČŽa-z(\[])", t)
    drop = re.compile(r"^\(?(previously|was\b|split (from|off)|replaces|moved off|"
                      r"corrects|correction|geocoded)|\b(user|maintainer|old cache|"
                      r"auto-match\w*|auto-geocode|geocoder|singleton|Nominatim)\b|"
                      r"^moved\b|supersed|old pin|kept =1", re.I)
    t = " ".join(p for p in parts if not drop.search(p))
    t = re.sub(r"\(?\b[a-z]+(?:_[a-z0-9]+)+\b,?\s*:?\)?", "", t)
    t = t.replace(" (Engel2021)", "").replace("(OCR; ", "(")
    t = re.sub(r"\s*[—–-]\s*fuzzy at", "; placed approximately at", t)
    t = re.sub(r",?\s*\b(fuzzy|relabel)\b", "", t)
    t = t.replace("not on OSM", "not on modern maps")
    t = re.sub(r"\bOur\b", "The", t)
    t = re.sub(r"\bour\b", "the", t)
    t = t.strip(" ;,-—")
    for pattern, repl in WORDING:
        t = re.sub(pattern, repl, t)
    t = re.sub(r"\s{2,}", " ", t).strip(" ;,-—")
    t += ")" * (t.count("(") - t.count(")"))   # a dropped clause closed it
    # a bare label ("Voćin", "Baničevec=Bancz") is not a reason
    return t[0].upper() + t[1:] if len(t) >= 35 else ""


def references(text, county, bib):
    keys = [b["key"] for b in bib if re.search(b["pattern"], text or "")]
    # the generic key only when no particular volume or article was named
    for stem in ("heller", "pavles", "andric"):
        if any(k.startswith(stem + "_") for k in keys) and stem in keys:
            keys.remove(stem)
    if "heller" in keys:
        vol = {1: "heller_cris", 2: "heller_var", 3: "heller_ver",
               4: "heller_zagr"}.get(county)
        if vol:
            keys[keys.index("heller")] = vol
    return keys


# ---- the tax-list book's own modern name --------------------------------
_ADJ = {"donji", "donja", "donje", "gornji", "gornja", "gornje", "veliki",
        "velika", "velike", "mali", "mala", "male", "stari", "stara", "novi",
        "nova", "d", "g", "v", "m", "sv", "sveti", "sveta"}


def _plain(s):
    import unicodedata
    s = unicodedata.normalize("NFKD", (s or "").lower().replace("đ", "dj"))
    return "".join(c for c in s if not unicodedata.combining(c))


def _keys(name):
    out = set()
    for part in re.split(r"[,;/]", re.sub(r"\([^)]*\)", " ", name or "")):
        words = re.findall(r"[a-z]+", _plain(part))
        core = [w for w in words if w not in _ADJ] or words
        if core:
            out.add(" ".join(core))
            out.update(w for w in core if len(w) > 4)
    return {k for k in out if len(k) > 2}


def _level(k):
    """Hungarian/Latin spellings levelled: Adamowcz = Adamovec."""
    k = k.replace("w", "v").replace("y", "i").replace("cz", "c")
    return re.sub(r"(?<=\w)e(?=c)", "", k)


def _book_differs(book, modern):
    """The book's reading, if it matches nothing in our modern place."""
    from difflib import SequenceMatcher
    ours = _keys(modern)
    kb = _keys(book)
    if not kb or kb & ours:
        return False
    return not any(SequenceMatcher(None, _level(a), _level(b)).ratio() >= 0.8
                   for a in kb for b in ours)


def _book_sentence(readings, reason):
    """'The tax-list book reads this as X.' when it differs and is not
    already in the text; names are printed in capitals in the book."""
    if re.search(r"tax-list book|Popisi", reason):
        return ""                      # the note already speaks of the book
    names = []
    for r in readings:
        r = r.strip(" ,")
        if not r:
            continue
        nice = r.title().replace(" U ", " u ").replace(" Kod ", " kod ")
        if nice.lower().split("(")[0].strip()[:6] in reason.lower():
            continue
        if nice not in names:
            names.append(nice)
    if not names:
        return ""
    return ("The tax-list book reads this as "
            + " or ".join(names[:3]) + ".")


def build_evidence(con):
    """(evidence by authority id, bibliography used) for the map payload."""
    bib = _rows("bibliography.csv")
    cur = con.cursor()
    spell, given, auth_of = {}, {}, {}
    for pid, aid, name, modern in cur.execute("""
        SELECT x.place_id, x.authority_id, x.historical_name, p.modern_place
        FROM place_crosswalk x JOIN places p ON p.place_id = x.place_id
        ORDER BY x.place_id"""):
        auth_of[str(pid)] = aid
        if name not in spell.setdefault(aid, []):
            spell[aid].append(name)
        if modern:
            given.setdefault(aid, set()).add(modern.casefold().strip(" ?,"))
    book_read = {}
    for aid, bm in cur.execute("""
        SELECT x.authority_id, p.modern_place FROM place_crosswalk x
        JOIN places p ON p.place_id = x.place_id
        WHERE p.modern_place IS NOT NULL AND TRIM(p.modern_place) <> ''"""):
        book_read.setdefault(aid, [])
        if bm not in book_read[aid]:
            book_read[aid].append(bm)
    curated = {}
    for r in _rows("place_evidence.csv"):
        if r["place_id"] not in auth_of:
            raise SystemExit(f"place_evidence.csv: no place {r['place_id']}")
        curated.setdefault(auth_of[r["place_id"]], []).append(r)
    found = {}
    for r in _rows("literature_matches.csv"):
        aid = auth_of.get(r["place_id"])
        if aid and r["level"] in ("confirms", "supports"):
            m = [r["source_key"], r["locator"], r["attested_form"],
                 r["modern"], 1 if r["level"] == "confirms" else 0]
            if m not in found.setdefault(aid, []):
                found[aid].append(m)

    evidence, used, stale = {}, set(), []
    for aid, modern, county, lat, review, note, source in cur.execute("""
        SELECT authority_id, modern_place, county_id, lat, needs_review,
               geo_note, geo_source FROM place_authority
        WHERE COALESCE(hide_from_map, 0) = 0"""):
        note = note or ""
        reason = tidy(note, source)
        # a sentence about an earlier pin does not support this one
        current = re.sub(r"\b(Was|was pinned|Previously|Replaces)\b[^.]*", "", note)
        refs = references(current, county, bib) if lat is not None else []
        stamp = hashlib.sha1(note.encode("utf-8")).hexdigest()[:10]
        rows = []
        for c in curated.get(aid, []):
            if c.get("note_hash") and c["note_hash"] != stamp:
                stale.append(c["place_id"])     # the pin's note has changed
            else:
                rows.append(c)
        if CROATIAN.search(reason):
            reason = ""          # untranslated working note: references only
        added = []
        for c in rows:
            keys = c["sources"].split(";") if c["sources"] else []
            if c["reason"].startswith("+"):          # add to the automatic text
                added.append(c["reason"][1:].strip())
                refs = refs + [k for k in keys if k not in refs]
            else:                                    # replace it
                reason = c["reason"]
                refs = [] if keys == ["-"] else keys or refs
        if reason and reason[-1] not in ".!?)'":
            reason += "."
        reason = " ".join(x for x in [reason] + added if x)
        matches = found.get(aid, [])
        if lat is None:
            basis = "none"
        elif re.search(r"FUZZY|\bapprox|pribli[zž]no|area only", note, re.I):
            basis = "area"
        elif refs or reason:
            basis = "cited" if refs else "reason"
        elif any(m[4] for m in matches):
            basis = "confirmed"
        elif (modern or "").casefold() in given.get(aid, ()):
            basis = "dataset"
        elif source == "nominatim":
            basis = "name"
        else:
            basis = "hand"
        if "is not located" in reason or reason.startswith("Only the area is known"):
            basis = "area"
        if "this is doubtful" in reason:
            basis = "doubt"
        if lat is not None and modern:
            diff = [b for b in book_read.get(aid, [])
                    if _book_differs(b, modern)]
            if diff and len(diff) == len(book_read.get(aid, [])):
                sent = _book_sentence(diff, reason)
                if sent:
                    if reason and reason.rstrip()[-1] not in ".!?":
                        reason = reason.rstrip() + "."
                    reason = (reason.rstrip() + " " if reason else "") + sent
        e = {"b": basis}
        if reason:
            e["r"] = reason
        if refs:
            e["s"] = refs
        if matches:
            e["m"] = matches
        if len(spell.get(aid, [])) > 1:
            e["v"] = spell[aid]
        evidence[str(aid)] = e
        used.update(refs, (m[0] for m in matches))
    if stale:
        print(f"  place_evidence.csv: skipped rows whose note changed, "
              f"place_id {', '.join(stale)}")
    missing = used - {b["key"] for b in bib}
    if missing:
        raise SystemExit(f"bibliography.csv: unknown source keys {sorted(missing)}")
    return evidence, {b["key"]: [b["citation"], b["url"]]
                      for b in bib if b["key"] in used}


if __name__ == "__main__":
    import collections
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    con = sqlite3.connect(os.path.join(ROOT, "db", "tax_lists.sqlite"))
    ev, _ = build_evidence(con)
    print(collections.Counter(e["b"] for e in ev.values()))
    for aid, e in ev.items():
        if INTERNAL.search(e.get("r", "")):
            print("INTERNAL", aid, e["r"])
    bib = _rows("bibliography.csv")
    for aid, name, note, src in con.execute(
            "SELECT authority_id, canonical_name, geo_note, geo_source "
            "FROM place_authority WHERE lat IS NOT NULL"):
        t = tidy(note, src)
        if CROATIAN.search(t) and "--croatian" in sys.argv:
            print("HR", aid, name, "|", t)
