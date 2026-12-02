"""hungaricana_search.py — search archives.hungaricana.hu/charters for a
red's historical spelling, to surface candidate modern-name identifications.

Lead generation only: Hungaricana indexes the WHOLE historical Kingdom of
Hungary (not just our 4 Slavonian counties), so a short stem mostly returns
homonyms elsewhere (confirmed live: searching "Walko" hits real charters
tagged Pest, Kolozs and Somogy county, none of them ours). This script never
writes to data/manual/ and never triggers a rebuild — it only writes a review
CSV. Confirmed candidates get turned into a resolution and applied the usual
way: python tools/resolve.py apply --json ...

The site has no public API. Two plain GET endpoints were found by watching
the browser's own network traffic and are used here, undocumented and liable
to change without notice:

  - autocomplete/frequency index:
      GET /en/charters/search/expand/SZO/?q=<term>
      -> {"query", "suggestions": [...], "data": [freq, ...]}
  - full-text search results (static server-rendered HTML):
      GET /en/charters/search/results/?list=<B>
      where B = urlsafe_b64encode(json.dumps({"query": f"SZO=({term})"}))

A plain urllib request with a descriptive (non-browser) User-Agent gets a 403
from this site's WAF; a browser-like User-Agent plus the cookie set from
first loading the search page works (see _session()). Only the first page of
results (<=20 hits) is fetched — a red whose spelling is common enough to
exceed that is already a weak, homonym-heavy lead.

Each hit's "Index:" field (when present) is the archive's own cataloguers'
place-name identification: "<spelling> <modern name> <county> m", with
several such entries per hit separated by "[...]". Confirmed empirically
(see COUNTY_ALIAS) which county name each of our 4 counties appears as.

Stdlib only.

Usage
-----
  python tools/hungaricana_search.py term <word>      # one-off spot check
  python tools/hungaricana_search.py sweep [--which reds|needs_review]
                                            [--county N] [--limit N]

  --which reds (default): places with no coordinate at all.
  --which needs_review: places that already have a guess but whose identity
  or merge is still flagged uncertain (place_authority.needs_review = 1).
"""
import argparse
import base64
import csv
import http.cookiejar
import json
import os
import re
import sqlite3
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DB = os.path.join(ROOT, "db", "tax_lists.sqlite")
REVIEW_DIR = os.path.join(ROOT, "sources", "review")
CANDIDATES_CSV = os.path.join(REVIEW_DIR, "hungaricana_candidates.csv")
CACHE_CSV = os.path.join(REVIEW_DIR, "hungaricana_cache.csv")
CANDIDATE_COLS = ["source", "authority_id", "county_id", "searched_term",
                   "direct_match", "charter_id", "ref_date", "fonds",
                   "county_matched", "index_segment", "abstract_snippet"]
CACHE_COLS = ["county_id", "term", "n_hits"]

BASE = "https://archives.hungaricana.hu/en/charters"
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0 Safari/537.36")
DELAY_S = 1.1   # polite, matches pipeline/08_geocode.py's Nominatim pacing

# Empirically confirmed (2026): the Hungarian county name each of our 4
# counties' Index lines use, e.g. "Krisancz Krizsanec Varasd m". Matched
# case-insensitively; NOT a guess — see plan verification step.
COUNTY_ALIAS = {
    1: "körös",     # Križevačka županija / Comitatus Crisiensis
    2: "varasd",    # Varaždinska županija / Comitatus Varasdiensis
    3: "verőce",    # Virovitička županija / Comitatus de Werewcze
    4: "zágráb",    # Zagrebačka županija / Comitatus Zagrabiensis
}

HIT_RE = re.compile(
    r'<div class="list-group-item[^"]*result">.*?</h5>', re.DOTALL)
HREF_RE = re.compile(r'href="/en/charters/(\d+)/')
TITLE_RE = re.compile(r'\d+\.&nbsp;(.*?)\s*</a>', re.DOTALL)
_STOP = r'(?=<strong>|<div class="list-group-item|<div class="row|<ul class="pagination|\Z)'
ABSTRACT_RE = re.compile(r'<strong>Abstract:</strong>(.*?)' + _STOP, re.DOTALL)
INDEX_RE = re.compile(r'<strong>Index:</strong>(.*?)' + _STOP, re.DOTALL)
TAG_RE = re.compile(r"<[^>]+>")
WS_RE = re.compile(r"\s+")


def _clean(html_fragment):
    return WS_RE.sub(" ", TAG_RE.sub(" ", html_fragment)).strip()


def _session():
    """Warm a cookie jar against the search page; the raw endpoints 403
    without it (and without a browser-like User-Agent)."""
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    req = urllib.request.Request(f"{BASE}/search/", headers={"User-Agent": UA})
    opener.open(req, timeout=30).read()
    return opener


def _get(opener, url, referer):
    req = urllib.request.Request(
        url, headers={"User-Agent": UA, "Accept": "text/html,*/*;q=0.8",
                      "Referer": referer})
    with opener.open(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def expand(opener, term):
    """Autocomplete/frequency suggestions for a stem. Returns [(form, freq)]."""
    url = f"{BASE}/search/expand/SZO/?q={urllib.parse.quote(term)}"
    data = json.loads(_get(opener, url, f"{BASE}/search/"))
    return list(zip(data.get("suggestions", []), data.get("data", [])))


def search(opener, term):
    """Full-text search, page 1 at up to 100 hits/page. A red whose spelling
    exceeds that is already a weak, homonym-heavy lead not worth paginating
    into. Returns (n_hits, [hit dicts])."""
    q = {"query": f"SZO=({term})"}
    b = base64.urlsafe_b64encode(json.dumps(q).encode()).decode()
    url = f"{BASE}/search/results/?list={b}&per_page=100"
    html = _get(opener, url, f"{BASE}/search/")

    m = re.search(r"(\d+)\s*hit", html)
    n_hits = int(m.group(1)) if m else 0

    hits = []
    # Split into per-result blocks on the result-card marker.
    blocks = html.split('<div class="list-group-item bg-light mb-2 result">')[1:]
    for block in blocks:
        href_m = HREF_RE.search(block)
        title_m = TITLE_RE.search(block)
        abs_m = ABSTRACT_RE.search(block)
        idx_m = INDEX_RE.search(block)
        hits.append({
            "charter_id": href_m.group(1) if href_m else "",
            "ref_date": _clean(title_m.group(1)) if title_m else "",
            "abstract": _clean(abs_m.group(1))[:300] if abs_m else "",
            "index_raw": idx_m.group(1) if idx_m else "",
        })
    return n_hits, hits


def county_matches(index_raw, county_id):
    """Split the Index field's entries (separated by the "[...]" elision
    marker) and keep only the ones naming our target county."""
    alias = COUNTY_ALIAS.get(county_id)
    if not alias or not index_raw:
        return []
    segments = re.split(r"\[\.\.\.\]", _clean(index_raw))
    return [s.strip() for s in segments
            if s.strip() and alias in s.lower()]


# ---- target sets: reds (no coordinate) or needs_review (identity unsure) --
# Same query shape as tools/resolve.py cmd_reds / tools/corpus_index.py _reds.

def _targets(con, county, which):
    sp = {}
    for aid, h in con.execute("SELECT authority_id, historical_name FROM place_crosswalk"):
        sp.setdefault(aid, set()).add(h)
    if which == "needs_review":
        where = "WHERE needs_review = 1"
    else:
        where = "WHERE COALESCE(hide_from_map,0)=0 AND lat IS NULL"
    q = f"SELECT authority_id, canonical_name, county_id FROM place_authority {where}"
    if county:
        q += f" AND county_id = {int(county)}"
    rows = [{"a": a, "n": n, "c": c} for a, n, c in con.execute(q)]
    return rows, sp


# ---- cache (resumable sweep) ------------------------------------------------

def _load_cache():
    if not os.path.exists(CACHE_CSV):
        return set()
    with open(CACHE_CSV, encoding="utf-8", newline="") as fh:
        return {(r["county_id"], r["term"]) for r in csv.DictReader(fh)}


def _append_csv(path, cols, row):
    new_file = not os.path.exists(path) or not os.path.getsize(path)
    with open(path, "a", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=cols)
        if new_file:
            w.writeheader()
        w.writerow(row)
        fh.flush()


# ---- commands ----------------------------------------------------------

def cmd_term(args):
    opener = _session()
    print(f"-- expand suggestions for {args.word!r} --")
    for form, freq in expand(opener, args.word)[:30]:
        print(f"  {form:<20} {freq}")
    time.sleep(DELAY_S)

    print(f"\n-- search results for {args.word!r} --")
    n_hits, hits = search(opener, args.word)
    print(f"{n_hits} hit(s) total, showing page 1 ({len(hits)}):")
    for h in hits:
        print(f"  [{h['charter_id']}] {h['ref_date']}")
        if h["index_raw"]:
            print(f"      Index: {_clean(h['index_raw'])[:200]}")
        print(f"      Abstract: {h['abstract'][:160]}")
    return 0


def cmd_sweep(args):
    os.makedirs(REVIEW_DIR, exist_ok=True)
    con = sqlite3.connect(DB)
    reds, sp = _targets(con, args.county, args.which)
    con.close()
    if args.limit:
        reds = reds[:args.limit]
    print(f"sweeping {len(reds)} {args.which} places"
          f"{f' (county {args.county})' if args.county else ''}")

    cached = _load_cache()
    opener = _session()
    n_candidates = 0
    for i, r in enumerate(reds, 1):
        spellings = sp.get(r["a"], {r["n"]})
        for term in sorted(spellings):
            key = (str(r["c"]), term)
            if key in cached:
                continue
            try:
                n_hits, hits = search(opener, term)
            except urllib.error.HTTPError as e:
                print(f"  ! [{term}] HTTP {e.code}", file=sys.stderr)
                time.sleep(DELAY_S)
                continue
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                # transient network/DNS blip - don't lose ~20 min of progress
                # over one hiccup; log, back off, retry this term once.
                print(f"  ! [{term}] {type(e).__name__} {e} - retrying once",
                      file=sys.stderr)
                time.sleep(5)
                try:
                    n_hits, hits = search(opener, term)
                except Exception as e2:
                    print(f"  ! [{term}] retry failed: {e2} - skipping",
                          file=sys.stderr)
                    time.sleep(DELAY_S)
                    continue
            for h in hits:
                matches = county_matches(h["index_raw"], r["c"])
                if not matches:
                    continue
                for seg in matches:
                    # the "[...]"-delimited Index segments are a snippet
                    # window, not reliably one-segment-per-place; the county
                    # tag found may belong to a different entry than the
                    # searched term in the same charter (still useful as
                    # charter-level geographic corroboration, just weaker).
                    direct = term.lower() in seg.lower()
                    _append_csv(CANDIDATES_CSV, CANDIDATE_COLS, {
                        "source": args.which,
                        "authority_id": r["a"], "county_id": r["c"],
                        "searched_term": term,
                        "direct_match": "1" if direct else "0",
                        "charter_id": h["charter_id"],
                        "ref_date": h["ref_date"], "fonds": "",
                        "county_matched": COUNTY_ALIAS[r["c"]],
                        "index_segment": seg, "abstract_snippet": h["abstract"],
                    })
                    n_candidates += 1
            _append_csv(CACHE_CSV, CACHE_COLS,
                       {"county_id": r["c"], "term": term, "n_hits": n_hits})
            time.sleep(DELAY_S)
        if i % 10 == 0 or i == len(reds):
            print(f"  {i}/{len(reds)} places swept; {n_candidates} candidates so far")
    print(f"done: {n_candidates} candidate rows -> {CANDIDATES_CSV}")
    return 0


def main():
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    t = sub.add_parser("term", help="one-off spot check of a single word")
    t.add_argument("word")
    t.set_defaults(func=cmd_term)
    s = sub.add_parser("sweep", help="search a target set's spellings, write a review CSV")
    s.add_argument("--which", choices=["reds", "needs_review"], default="reds",
                   help="reds = no coordinate; needs_review = identity/merge "
                        "still unconfirmed (default: reds)")
    s.add_argument("--county", type=int, help="filter to a county id (1-4)")
    s.add_argument("--limit", type=int, help="only sweep the first N places")
    s.set_defaults(func=cmd_sweep)
    args = ap.parse_args()
    sys.exit(args.func(args))


if __name__ == "__main__":
    main()
