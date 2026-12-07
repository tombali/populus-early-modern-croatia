"""Step 3 — Build dimension / lookup tables.

Reads data/interim/clean_rows.csv and derives the deduplicated dimension tables
with stable surrogate keys. Natural keys are deterministic (sorted) so reruns
produce identical IDs. Writes one CSV per table to data/clean/.
"""
import csv
import os
from collections import Counter, defaultdict

from common import (CLEAN_DIR, CLEAN_ROWS_CSV, SUPPLEMENT_FIRST_ROW,
                    ensure_dirs, load_place_splits)
from glosses import (INSTITUTION_GLOSS, SETTLEMENT_TYPE_GLOSS, STATUS_GLOSS,
                     TITLE_GLOSS)


def write_csv(name, headers, rows):
    path = os.path.join(CLEAN_DIR, name)
    with open(path, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(headers)
        w.writerows(rows)
    print(f"  {name}: {len(rows)} rows")


def main():
    ensure_dirs()
    with open(CLEAN_ROWS_CSV, encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))

    # --- counties -----------------------------------------------------------
    county_keys = sorted({(r["county_name_hr"], r["comitatus_latin"])
                          for r in rows if r["county_name_hr"]})
    county_id = {k: i + 1 for i, k in enumerate(county_keys)}
    write_csv("counties.csv", ["county_id", "name_hr", "comitatus_latin"],
              [[county_id[k], k[0], k[1]] for k in county_keys])

    # --- census_campaigns ---------------------------------------------------
    camp_keys = sorted({(r["year"], r["year_circa"], r["year_note"],
                         r["tax_type"]) for r in rows})
    camp_id = {k: i + 1 for i, k in enumerate(camp_keys)}
    write_csv("census_campaigns.csv",
              ["campaign_id", "year", "year_circa", "year_note", "tax_type"],
              [[camp_id[k], k[0], k[1], k[2], k[3]] for k in camp_keys])

    # --- judicial_districts (judge within a county) -------------------------
    dist_keys = sorted({(r["judge_name"], r["county_name_hr"],
                         r["comitatus_latin"])
                        for r in rows if r["judge_name"]})
    dist_id = {k: i + 1 for i, k in enumerate(dist_keys)}
    write_csv("judicial_districts.csv",
              ["district_id", "judge_name", "county_id"],
              [[dist_id[k], k[0], county_id[(k[1], k[2])]] for k in dist_keys])

    # --- places (toponym within a county; modern name consolidated) ---------
    modern_by_place = defaultdict(Counter)
    uncertain_by_place = defaultdict(bool)
    place_keys, sheet_keys, first_row = set(), set(), {}
    splits = load_place_splits()
    natural_keys = set()  # keys with at least one row not moved by a split
    # Splits of spreadsheet rows added after the first supplement-row split
    # are "late": they must not take part in the numbering of earlier places.
    late, seen_supp = set(), False
    for s in splits:
        if int(s) >= SUPPLEMENT_FIRST_ROW:
            seen_supp = True
        elif seen_supp:
            late.add(int(s))
    split_pos = {n: i for i, n in reversed(list(enumerate(splits.values())))}
    for r in rows:
        if not r["place_historical"]:
            continue
        k = (r["place_historical"], r["county_name_hr"], r["comitatus_latin"])
        place_keys.add(k)
        if int(r["source_row"]) not in {int(s) for s in splits}:
            natural_keys.add(k)
        if int(r["source_row"]) not in late:
            first_row.setdefault(k, int(r["source_row"]))
        if (int(r["source_row"]) < SUPPLEMENT_FIRST_ROW
                and int(r["source_row"]) not in late):
            sheet_keys.add(k)
        if r["modern_place"]:
            modern_by_place[k][r["modern_place"]] += 1
        if r["modern_uncertain"] == "1" or (r["modern_place"] == "" and
                                            r["modern_uncertain"] == "1"):
            uncertain_by_place[k] = True
    # Places created by data/manual/place_splits.csv from spreadsheet rows are
    # numbered after all others, in file order; places named only in the
    # Popisi supplement after those, in order of first appearance (the
    # supplement only grows at the end); and new names made by a supplement-row
    # or late split last of all, in file order, so none of these shifts an
    # existing place_id (place_overrides.csv is keyed on place_id). Such a
    # split may also move a row into a spelling that already exists.
    split_order = list(dict.fromkeys(
        v for s, v in splits.items()
        if int(s) < SUPPLEMENT_FIRST_ROW and int(s) not in late))
    rank = {n: i for i, n in enumerate(split_order)}
    supp_only = {k for k in place_keys
                 if k not in sheet_keys and k[0] not in rank}
    place_keys = (sorted(k for k in place_keys
                         if k[0] not in rank and k not in supp_only) +
                  sorted((k for k in place_keys if k[0] in rank),
                         key=lambda k: (rank[k[0]], k)) +
                  sorted(supp_only, key=lambda k: (
                      (0, first_row[k], k) if k in natural_keys
                      else (1, split_pos[k[0]], k))))
    place_id = {k: i + 1 for i, k in enumerate(place_keys)}
    place_rows = []
    for k in place_keys:
        modern = (modern_by_place[k].most_common(1)[0][0]
                  if modern_by_place[k] else "")
        uncertain = "1" if uncertain_by_place[k] else ""
        place_rows.append([place_id[k], k[0], county_id[(k[1], k[2])],
                           modern, uncertain])
    # Coordinates live on place_authority (the deduplicated grain), filled by
    # 06_place_authority.py from the geocode cache — not per raw spelling here.
    write_csv("places.csv",
              ["place_id", "historical_name", "county_id", "modern_place",
               "modern_uncertain"], place_rows)

    # --- persons ------------------------------------------------------------
    person_keys = sorted({(r["first_name"], r["surname"]) for r in rows
                          if r["first_name"] or r["surname"]})
    person_id = {k: i + 1 for i, k in enumerate(person_keys)}
    write_csv("persons.csv",
              ["person_id", "first_name", "surname", "normalized_name"],
              [[person_id[k], k[0], k[1], ""] for k in person_keys])

    # --- small controlled vocabularies --------------------------------------
    settlement_codes = sorted({r["settlement_type"] for r in rows
                               if r["settlement_type"]})
    write_csv("settlement_types.csv", ["code", "latin", "english"],
              [[c, *SETTLEMENT_TYPE_GLOSS.get(c, (c, ""))]
               for c in settlement_codes])

    status_codes = sorted({r["family_status"] for r in rows
                           if r["family_status"]})
    write_csv("status_codes.csv", ["code", "english"],
              [[c, STATUS_GLOSS.get(c, "")] for c in status_codes])

    title_codes = sorted({r["title"] for r in rows if r["title"]})
    write_csv("title_codes.csv", ["code", "english"],
              [[c, TITLE_GLOSS.get(c, "")] for c in title_codes])

    inst_codes = sorted({r["institution_office"] for r in rows
                         if r["institution_office"]})
    write_csv("institution_codes.csv", ["code", "english"],
              [[c, INSTITUTION_GLOSS.get(c, "")] for c in inst_codes])

    print("Dimensions built.")


if __name__ == "__main__":
    main()
