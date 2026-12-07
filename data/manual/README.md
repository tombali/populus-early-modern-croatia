# Manual curation inputs

These files let a human correct the automatic pipeline. They are read by the
pipeline if present and always take priority over the automatic logic. Edit
them, then re-run `python pipeline/run_all.py`.

## `place_overrides.csv`

Overrides the automatic place-name authority grouping
(`pipeline/06_place_authority.py`). Columns:

| column | required | meaning |
|---|---|---|
| `place_id` | yes | a raw place id from `data/clean/places.csv` |
| `group_key` | yes | free label; all rows sharing a `group_key` are forced into the **same** authority |
| `canonical_name` | no | force the canonical name for that group |
| `modern_place` | no | force the modern identification for that group |
| `needs_review` | no | `1` forces yellow (fuzzy) even over a confident merge; `0` forces green (confirmed) even over a raw modern_place conflict |

**A place listed here is removed from whatever the algorithm decided** and
placed in the group you name — so this both *merges* places the algorithm kept
apart and *splits* places it wrongly merged.

**`group_key = =<place_id>`** joins the place to whatever group that other
place ends up in, whether automatic or overridden. Use it to attach a new
spelling to an existing place without listing every member of its group. The
build stops if the target is missing or is itself a join. The joined row's
other columns are ignored; the target group's settings apply.

**`modern_place = UNKNOWN`** is a reserved sentinel meaning "researched and
genuinely unidentified" — it blanks the modern name and forces the place red
(no coordinate), and unlike simply leaving `modern_place` empty, it also
overrides any guess the raw source itself carried in `places.csv` for that
spelling. Use this to retract a previous identification you've since
disproved, rather than leaving a guessed coordinate in place.

### How to find what needs fixing

Query the database view that lists low-confidence groups:

```sql
SELECT * FROM v_places_needing_review;      -- fuzzy / conflicting merges
```

Look up the `place_id`s for the spellings involved:

```sql
SELECT place_id, historical_name, county_id FROM places
WHERE historical_name IN ('Zalathnok', 'Zlathnok', 'Zalathnak');
```

### Examples

Force three spellings into one authority and name it:

```csv
place_id,group_key,canonical_name,modern_place
3421,zalathnok,Zalathnok,ZLATNIK
3690,zalathnok,Zalathnok,ZLATNIK
3420,zalathnok,Zalathnok,ZLATNIK
```

Split a place the algorithm wrongly absorbed — give it its own unique
`group_key`:

```csv
place_id,group_key,canonical_name,modern_place
1234,not-sisak-something-else,Something Else,
```

## `place_splits.csv`

Splits a raw place spelling that mixes two different places, by moving single
source rows onto a new historical name before the dimensions are built
(`pipeline/02_clean_split.py`). Use it when `place_overrides.csv` cannot help
because the wrong entries share one `place_id`. Columns:

| column | required | meaning |
|---|---|---|
| `source_row` | yes | the entry's `source_row` (1-based Excel data row) |
| `historical_name` | yes | new spelling for that row; pick a name no raw spelling uses, e.g. `Thoplycza (Skarica)` |
| `note` | no | why the row was moved |

Each new name becomes a new place in `places.csv`. `pipeline/03_build_dimensions.py`
numbers these places **after** all ordinary places, in the order of first
appearance in this file, so a split never renumbers an existing `place_id`.
Only append rows here; then give the new `place_id` a row in
`place_overrides.csv`. Re-run from step 02 (`python pipeline/run_all.py`).

## `code_overrides.csv`

Overrides the automatic canonical grouping of the controlled vocabularies
(`pipeline/07_code_authority.py`). Columns:

| column | required | meaning |
|---|---|---|
| `table` | yes | which code list: `institution_codes`, `title_codes`, or `status_codes` |
| `code` | yes | the verbatim `code` value to reassign |
| `group_key` | yes | free label; all rows sharing one force the same canonical group |
| `canonical` | no | the canonical label for that group |

Candidate merges the algorithm did **not** apply automatically (a shorter form
that is a token-prefix of a fuller one) are listed in
`data/interim/code_merge_suggestions.csv`. Review that file and, to accept a
merge, add override rows. Query low-confidence auto-merges with:

```sql
SELECT code, canonical FROM institution_codes WHERE needs_review = 1;
```

### Example — merge all spellings of the Turopolje noble commune

```csv
table,code,group_key,canonical
institution_codes,Nobiles Campi Zagrabiensis,nobiles-campi-zagrabiensis,Turopoljska plemenita općina (Nobiles Campi Zagrabiensis)
institution_codes,Nobiles campi,nobiles-campi-zagrabiensis,Turopoljska plemenita općina (Nobiles Campi Zagrabiensis)
institution_codes,Nobiles campi Zagrabiensis,nobiles-campi-zagrabiensis,Turopoljska plemenita općina (Nobiles Campi Zagrabiensis)
```

## `geocode_cache.csv`

Coordinate cache produced by `pipeline/08_geocode.py` (OSM Nominatim, Croatia).
`06_place_authority.py` reads it to fill `place_authority.lat` / `lon`. Columns:
`query`, `lat`, `lon`, `display_name`, `source`.

- A row with empty `lat` is a name Nominatim could not match — **fill `lat`/`lon`
  by hand and set `source` to `manual`** to pin it.
- `08_geocode.py` never re-queries a name already present (except rows whose
  `source` is `error`, which it retries), so manual rows are preserved.
- To force a re-geocode of one name, delete its row and re-run `08_geocode.py`.

## `person_overrides.csv`

Overrides the automatic person name-normalisation
(`pipeline/09_person_authority.py`). Columns: `person_id`, `group_key`,
`canonical`. Persons sharing a `group_key` get the same `normalized_name`; use
it to merge spelling variants that fold differently (e.g. a dropped vowel), or
to set a preferred canonical spelling. Auto-merging is exact-fold only, so this
is where cross-fold family-name merges go.

## `map_notes.csv`

Curator notes shown in the map popup (`web/build_web.py`). Columns:
`source_row` (the entry the note belongs to) and `note` (plain text). The note
is attached to that entry's place in that entry's census year; the build stops
if a `source_row` has no entry.

## `year_notes.csv`

`year,note`: a notice shown above the map when that year is selected. Use it
for things that affect a whole year, such as missing or duplicated lists, a
mix of tax types, or comparison lists rather than a census. `web/build_web.py`
stops if the year is not on the map. Cite the Popisi document and page.

## `popisi_supplement.csv`

Tax lists that the spreadsheet leaves out (its `NEDOSTAJE` rows), transcribed
from the Popisi edition (Adamček & Kampuš). `pipeline/common.py:load_raw_rows`
adds them after the spreadsheet rows, so steps 02 to 05 and `validate.py` treat
them like any other source row.

- The first 15 columns are the same as `data/raw/tax_lists_raw.csv`, filled in
  the compilers' style:
  - the holder's name is in the nominative;
  - "Castrum X" becomes `X-castrum`;
  - a deserted hearth has `taxable_raw` 0 and `abandoned_raw` `deserta N`;
  - a town's flat tax goes in a `(taxa N fl)` name.
- `source_row` starts at 100001 and runs in page order. It never collides with
  a spreadsheet row.
- `modern_place_raw` is left empty. A spelling the spreadsheet already has in
  the same county joins that place. A new spelling is numbered after every
  other place (see `03_build_dimensions.py`), so existing `place_id`s do not
  move, and it stays red until it is placed with `place_overrides.csv`.
- Extra columns are kept for checking but not loaded:
  - `popisi_doc` and `popisi_page` (printed page);
  - `paid_fl`, the "solvit fl." footnote, left empty where the edition prints
    none;
  - `note`, the list's own Latin remark, verbatim, or a transcriber's remark.

This CSV is the source of record. Documents are in the order doc 63, 32,
33, 36, 37, and new ones are only ever appended, so existing `source_row`s never
change. Supplement-only places are numbered in order of first appearance, so
a new document never moves an earlier place's ID.

| Popisi doc | List | Pages | Rows | Check against printed sums |
|---|---|---|---|---|
| 63 | 1566 Varaždin county | 193–198 | 160 | All four processus sums (518½, 321, 203½, 90½); paid amounts add up to the county total of 956½ fl. The town of Varaždin's 800 hearths are listed but kept out of the totals, as the edition notes. |
| 32 | 1517 Križevci, judge Stephanus Praschoczy | 89–94 | 396 | 17 of 18 column sums. The 18th matches the editors' corrected figure, "zbroj iznosi 249". |
| 33 | 1517 Križevci, judge Michael de Thomadas | 94–97 | 212 | All 11 segment sums, four of them as the editors' corrected figures. |
| 36 | 1517 Varaždin county, four processus (Leztak, Bekoych, Petrus litteratus, Myrkowczy) | 105–107 | 120 | All of the editors' page sums. The hearths marked "solvit" add up to the editors' corrected 622. |
| 37 | 1517 Varaždin county, the count ("connumeratio") of the same census as doc 36 | 108–112 | 119 | Prints no sums; spot-checked against the scan. |

- **Doc 37:** it lists, for each entry, the poor, free and deserted households,
  comma-joined in `other_holders_raw` as the compilers did for doc 31. Its
  `year_raw` reads "1517 connumeratio - duplikat popisa 36". `web/build_web.py`
  (`DUPLICATE_MARK`) leaves out of the map any list whose year note contains
  "duplikat", so 1517 Varaždin is not counted twice.
- **Doc 32, lines with no place printed:** the Čazma clergy and canons are
  assigned to "Chasma", with a note saying so. Other such lines keep an empty
  place.

## `value_corrections.csv`

Fixes typing slips in the spreadsheet, checked against the printed Popisi
edition. The raw CSV stays an exact copy of the spreadsheet.
`pipeline/common.py:load_raw_rows` applies the fixes before cleaning.

Columns:

| Column | Holds |
|---|---|
| `source_row` | The spreadsheet row being fixed |
| `field` | A column name of `tax_lists_raw.csv` |
| `raw_value` | The value the spreadsheet has |
| `corrected` | The value printed in the book |
| `evidence` | The Popisi page that shows it |

The build stops if a row or field does not exist. It also stops if the raw
value no longer equals `raw_value`, so that a stale fix is never applied
silently.

First batch: 12 hearth counts entered as "1.2" where the book prints 1½ (the
1567 and 1568 lists, pp. 200–216).

## "Why here" in the map popup

The popup explains each pin (`web/evidence.py`). Its text comes from the note
in `geocode_cache.csv` (`display_name`) that supplied the coordinate; working
remarks (who pinned it, earlier pins, batch labels) are stripped. Write new
notes in English and name the source, so they can be shown as they are.
`python web/evidence.py --croatian` lists notes that still need translating.

### `bibliography.csv`

`key, pattern, citation, url`. A note matching `pattern` (a regular
expression) cites `citation` in the popup. The pattern `(?!)` never matches:
such a source is cited only by key.

### `place_evidence.csv`

`place_id, reason, sources, note_hash`. Replaces the automatic text for the place that
`place_id` belongs to. A `reason` starting with `+` is added to the automatic
text instead. `sources` is an optional `;`-separated list of bibliography keys
(`-` for none). `note_hash` ties a replacement to the geocode note it rewrote
(the first 10 hex digits of the note's SHA-1): when the pin gets a new note, the
row is skipped and the build says so. Leave it empty to apply the row always.

### `literature_matches.csv`

Written by `python tools/confirm_literature.py`; do not edit by hand. Sources
found to name a place that cites none. Re-run after adding literature or
moving pins; conflicts are listed in `docs/literature_check.md`.
