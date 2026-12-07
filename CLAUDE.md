# CLAUDE.md

Croatian tax lists 1495–1596 (Adamček & Kampuš, "Popisi i obračuni poreza
u Hrvatskoj u XV. i XVI. stoljeću"). The repo holds:
- the raw and clean CSVs
- the manual curation files in `data/manual/` (see the README there)
- the SQLite database `db/tax_lists.sqlite`
- the web map `web/map.html`

## Start of every session: read `recap.md`
The user works on two laptops, each with its own Claude Code.
`recap.md` is the shared diary and change log that keeps them in sync.
- At the start of a session:
  - `git pull`.
  - Read `recap.md`, especially the latest entry and its
    "Open / next" list, before doing anything else.
- At the end of a session, or whenever the user commits, add or extend
  today's entry in `recap.md`:
  - Newest day first, headed with the date.
  - Three parts: "Done", "State at end of day" and "Open / next".
  - Include commit hashes, file and rule changes, and counts (map tiers,
    rows).
  - Commit it together with the work, so the other laptop sees it.

## Rules
- **Every place-name check uses all the sources**, for as long as it takes:
  - Engel (`engel.csv`).
  - Heller, with the page images when the OCR is unclear.
  - The tax-list book itself (Adamček & Kampuš): headings, neighbouring
    entries, and its place index, which separates same-name villages, e.g.
    "(kod Kalnika)".
  - The rest of the corpus (Pavleš, Buturac, Klaić, regesta and so on), and the
    web if these don't settle it.
  - A screen or script only picks where to look first; passing it is not a
    check. Say which entries were not read.
- Commit and push only when the user asks.
- Map colours:
  - **Green:** a place Engel or Heller identifies as our exact entry,
    backed by neighbour or estate evidence; or a primary-source document
    (a charter, register, etc., quoted directly or via a secondary source)
    that names our entry's exact historical form at that place.
  - **Yellow:** an identification only to the area; give these
    approximate (FUZZY) pins.
  - **Red:** not located.
- Don't override the user's own pins without asking.
- `data/manual/place_overrides.csv` and `geocode_cache.csv`:
  - Append rows only, with LF line endings.
  - Keep existing lines byte-for-byte.
- **Place IDs must not shift.** After a rebuild, compare the pid→name
  mapping with `git show HEAD:data/clean/places.csv`.

## Build
- Full rebuild, in bash from the repo root:
  ```
  export PYTHONIOENCODING=utf-8
  for s in 02_clean_split 03_build_dimensions 04_build_fact 06_place_authority \
           07_code_authority 09_person_authority 10_place_mentions 05_load_sqlite; do
    python pipeline/$s.py
  done
  python pipeline/validate.py
  python web/build_web.py
  python web/build_explorer.py
  ```
- After only an override or cache change: run 06, 05, `validate`, then
  `build_web` and `build_explorer`.
- After a data change, update the figures quoted in `README.md`,
  `web/index.html`, `web/README.md` and `docs/data_dictionary.md`
  (entry, place and person counts).
