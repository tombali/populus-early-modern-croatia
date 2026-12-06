# Recap: work diary and change log

Newest day first. Add an entry at the end of every working session (or
before switching laptops), then commit and push it with the work.
Each entry has three parts: what was done, the state at the end of the
day, and what is open next.

---

## 2026-12-06 (Sun): map popup details

### Done
- **Holders at merged spots:** each entry in "N entries at this spot" shows
  who holds it: an institution by its Latin name (e.g. *plebanus*), else
  the person, with the two largest and "+N more". It appears only when
  places at that spot have entries in the same year.
- **Why selišta were abandoned:** popups list the list's own status words
  (e.g. *combusti fumi*), with a keyword gloss (burned, deserted, through
  deaths, by the Turks, plague …) and the abandoned count.
- Both are built in `web/build_web.py` (`DATA.detail`). map.html grew from
  238 to 299 KB. The data itself is unchanged.
- **Year notices:** new `data/manual/year_notes.csv`, shown as a banner
  above the map for 1500, 1517, 1553, 1566, 1567, 1568 and 1570.
  The 1567 and 1568 wording was checked against Popisi pp. 205–209 and
  216–217.
- **Lists left off the map** (`MAP_EXCLUDE` in `web/build_web.py`; still in
  the database):
  - doc 37 (duplicate 1517 Varaždin count), as before;
  - 1567 Zagreb doc 67: hearths of 1566 not found in 1567. 1567 Zagreb now
    shows only doc 68 (466, the new hearths; the county total was 2,318);
  - 1553 Zagreb dimnica list: it was added on top of the dica list for the
    same places. 1553 Zagreb is now 2,745 (dica only).
- **Map subtitle:** "Taxable *selišta* in Zagreb, Križevci, Varaždin and
  Virovitica counties by year". Year notices sit below the legend.
- **County toggles:** a county with no data in the selected year is greyed
  out and its checkbox disabled.
- **Terrain layer (off by default):** a "Terrain" checkbox shows shaded
  relief, `web/img/terrain.png` (325 KB), made by the new
  `web/fetch_terrain.py` from the public AWS terrain tiles (z9, cached in
  `sources/terrain_tiles/`, not in git).
- **Modern borders and map extent:** `web/fetch_geo.py --borders` adds
  all 21 Croatian counties and the borders of HR, SI, HU, BA, RS, AT and IT
  to `web/geo.json`, clipped to a fixed extent (13.0–20.4 E,
  44.2–47.5 N, `WORLD` in `js/map.js`). Rivers are fetched over the same
  extent. At max zoom-out the view fills the box's shape inside that extent,
  so terrain and borders reach the edges; panning is clamped to it.
  Marker sizes are relative to the zoomed-out view (`vb.w/vb0.w`).
- **Coastline:** the country borders run out into territorial waters, so
  the sea coast was invisible. `web/fetch_geo.py --coast` adds the OSM
  coastline (`natural=coastline`, islets under ~1 km dropped) as
  `geo.coast`, drawn in the river colour. map.html is now 429 KB.
- **Place labels follow the marker-size slider,** by the square root of
  its value (1× → 11, 2× → 15.6, 5× → 24.6 units), so they grow more gently
  than the markers.
- Commit `1434b09` (pushed): the terrain, borders, coastline, pan limits,
  county greying and label sizing above.
- **"Modern borders" toggle** (on by default) hides the modern country and
  county borders; the coastline and rivers always show.
- **Coastline colour:** now the text colour (near-black, white in the dark
  theme), so it no longer looks like a river.

### Open / next
- **More rivers (not fetched yet):** `web/fetch_geo.py` now lists 30
  rivers (`RIVERS`: Danube, Tisza, Una, Vrbas, Bosna, Drina, Rába, plus
  minor ones such as Korana, Krapina, Lonja, Česma, Glogovnica, Ilova,
  drawn thinner) and falls back to Overpass mirrors. All servers were
  failing on 6 Dec; run `python web/fetch_geo.py --borders --rivers-only`
  later, then `python web/build_web.py`. The map still shows the four old
  rivers.

- Other popup ideas, not done yet:
  - trace the source of the 1570 "dodatno prema 1567" entries in Popisi;
  - flags for inferred (*) values, the 1.2 → 1.5 corrections and the
    Popisi-transcribed rows;
  - the reasons behind approximate (FUZZY) pins and manual splits.

---

## 2026-12-05 (Sat): the missing Popisi lists

### Done
- **1566 Varaždin list (Popisi doc 63, pp. 193–198):**
  - Transcribed 160 rows from the PDF of the book into the new
    `data/manual/popisi_supplement.csv`. The spreadsheet had skipped
    this list (its row "NEDOSTAJE 193-197").
  - The hearth counts match all four printed sums (518½, 321, 203½,
    90½). The payments match the 956½ fl total.
- **The missing 1517 lists:**
  - The spreadsheet's row 3700 reads "Nedostaje 1517: 89-97, 105-112".
    Transcribed those pages:

    | Doc | List | Pages | Rows |
    |---|---|---|---|
    | 32 | Križevci, judge Praschoczy | 89–94 | 396 |
    | 33 | Križevci, judge de Thomadas | 94–97 | 212 |
    | 36 | Varaždin | 105–107 | 120 |
    | 37 | Varaždin "connumeratio": a second count of the same census | 108–112 | 119 |

  - Doc 37 is stored, but its year note contains "duplikat", so
    `web/build_web.py` leaves it off the map and the trends.
  - Doc 32: 17 of 18 printed sums match; the 18th matches the
    editors' corrected sum. Doc 33: every segment sum matches.
    Doc 36: every sum matches, as does the 622 "solvit" total.
- **Pipeline changes:**
  - `common.load_raw_rows()` reads the spreadsheet rows, then the
    supplement. Supplement rows are numbered from `source_row` 100001,
    and the function also applies `value_corrections.csv`.
  - Step 03 numbers places that appear only in the supplement last, in
    order of first appearance, so existing place IDs never move.
- **`data/manual/value_corrections.csv`:** 12 hearth counts were typed
  as "1.2" where the book prints 1½ (1567/1568 Varaždin). Each
  correction checks the raw value before replacing it.
- **Identifying the new red places:**
  - New `=<place_id>` join syntax in `place_overrides.csv`.
  - 119 new spellings were joined to existing places in the same
    county.
  - 17 more were joined on Engel/Heller leads.
  - Newly placed:
    - Zenthmaria = Bednja and Zdelya = Zdelice (both confirmed).
    - Ratkovec Zlatarski: confirmed with the user's coordinates
      (Engel: Busanics family 1517).
    - Werbowcz (near Klenovec Humski) and Zloboda (near Narta):
      approximate (FUZZY).
  - Rows spelled "vayvodatus" are now hidden from the map, like
    "wayvodatus".
- Commits: `ea93020`, `a3b7248`, `b0d44d4` (all pushed).

### State at end of day
- Database: 12,799 tax entries, of which 1,007 come from the supplement.
- Map: 1,049 green, 721 yellow, 113 red places. Validation passes.

- **Figures updated:** the Browse page (`web/explorer.html`, last built
  1 Dec) was rebuilt with all 12,799 entries. Stale counts were fixed in
  `README.md`, `web/index.html`, `web/README.md` and
  `docs/data_dictionary.md`: 11,792 → 12,799 entries, 34 campaigns,
  4,152 places (1,896 merged), 4,445 persons, 98% mappable.
  `build_explorer.py` is now part of the rebuild steps.
- **Header image:** re-cropped from the full NSK scan of the
  Hirschvogel 1573 map (IIIF, 5000×3684), at the original scale but
  shifted east, so Agram sits below the gap between "tax" and "lists".
  It is one file, `web/img/hero-agram.jpg`; the left fade and the dark-theme
  shading are now done in `web/css/home.css`. The full scan is not in
  git, so keep a copy in `sources/` if a re-crop is needed.
- **Map: one dot per spot.** Places of the same colour (tier) pinned at
  exactly the same coordinates are now drawn as one marker, sized by their
  summed selišta. The popup lists every entry, and each note is prefixed
  with its place name. This is display only; the data is unchanged.
  It found 83 stacked spots among identified places. Many are a parish
  priest's holding entered apart from the estate; others are
  upper/lower parts of a village, or old villages now one place.
  Example: Hlebine 1507, where Ztrwga (estate) 90 + Ztruga (plebanus) 4
  = 94. Its two notes are in `data/manual/map_notes.csv`.

### Open / next
- 21 places from the 1517 lists are still red: no convincing
  Engel/Heller match.
- Possibly more NEDOSTAJE gaps: search `tax_lists_raw.csv` for
  "nedostaje" to check whether any are left.

---

## 2026-12-04 (Fri): locating places and cleaning up the map

### Done
- **Sources used for locating places:**
  - Heller (Comitatus Crisiensis, Zagrabiensis A–L / M–Z)
  - Buturac (parishes of the Zagreb diocese, 1334/1501)
  - Hrčak, Hungaricana and academic papers
  - Engel 2021 settlement database (Magyarország a középkor végén)
- These sources resolved many red places, e.g. Orosowcz → Orlovac
  Zdenački, Zylagh → Sveti Đurađ, Hewiz → Daruvar,
  Zenthdyenes → Dijaneš.
- **Yellow review:** went through every yellow place in samples 1–19
  against Engel/Heller. Many were confirmed green, others re-pinned.
- **New manual files and rules:**
  - `data/manual/place_splits.csv` moves single source rows to a new
    spelling when one spelling covers two different places, e.g.
    Thoplycza, Tremecz, Wynarcz, Zlathyna and Zent Ilona. Split places
    are numbered last, so no place ID shifts. Step 02 fails if a split
    would empty a place.
  - `place_authority.confirmed`: a place the curator confirms is green,
    even when a spelling carries the compilers' "?".
  - `data/manual/map_notes.csv` adds curator notes, shown in the map
    popup. The first note is on the 1568 Crisium flat tax of 500 fl.
- **Map outliers:**
  - Far-off pins of generic names were split off and re-pinned
    approximately in their list's area. This was redone with neighbours
    limited to the same year and county list and to green places only:
    128 clusters.
  - Mis-geocoded pins fixed:
    - Kabel had been geocoded to a football club in Zagreb.
    - Čazma had been geocoded to the Česma river.
    - Also Krapina, Kalnik, Toplica and Lukavac.
- **Geocode lookup fix:** a modern name with a qualifier in brackets now
  matches the full name first.
- **README:** literature list extended and refined (Engel, Petrić,
  Pavleš and others).
- Commits: `86ad2b4` … `78d7f0f` (all pushed).

### State at end of day
- About 93 places were red, all checked and judged unidentifiable.

---

## Working notes (both laptops)
- **Full rebuild**, from the repo root, in bash:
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
  After only an override or geocode-cache change, running 06, 05,
  validate, build_web and build_explorer is enough.
- **Step 01 (`01_extract.py`) needs `xlrd`**, which is not installed on
  this laptop. It is not needed unless the Excel source changes.
- **Not in git** (see `.gitignore`), so copy these by hand if the other
  laptop needs them:
  - `pdf/` and `sources/`, which hold the Heller/Buturac/Dobronić text
    corpus and its index.
  - The Popisi PDF, which is kept in Downloads.
  - The Engel CSV, which was used from a Claude session scratch folder.
    It is worth moving it into `sources/` on both machines.
