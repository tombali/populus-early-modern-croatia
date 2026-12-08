# Populus - Early-Modern Croatia tax lists

Structured, analysis-ready version of the tax censuses published in Ivan Kampuš
& Josip Adamček, *Popisi i obračuni poreza u Hrvatskoj u XV. i XVI. stoljeću*
(tax censuses and accounts of Croatia, 15th-16th c.).

This project turns the Excel transcription of the data from the Adamček and Kampuš book into a
clean, analysis-ready dataset:

- **Live web visualization** - browse the data at
  **[tombali.github.io/populus-early-modern-croatia](https://tombali.github.io/populus-early-modern-croatia/)**, including
  year-by-year maps (taxable and abandoned *selišta*, change, holders, density,
  coverage), charts, and a sortable, filterable, exportable browser over all
  12,799 entries.
- **Ready-to-use SQLite database** - the fully built,
  queryable database is committed at **[`db/tax_lists.sqlite`](db/tax_lists.sqlite)**.
  Open it and start querying immediately - no build step required.
- **Normalised star schema** - a `tax_entries` fact table plus dimension and
  lookup tables, with typed columns and stable identifiers.
- **Two delivery formats** - UTF-8 CSVs as the source of truth, plus the built
  **SQLite** database above with ready-made analysis views.
- **Reproducible, pure-Python pipeline** - one command rebuilds everything;
  no heavyweight dependencies.
- **Nothing from the source is discarded** - every cleaned row keeps its
  original Excel row number for traceability.
- **Raw spellings preserved** - kept verbatim alongside the merged/canonical
  forms used for analysis, so fidelity and usability coexist.

## Credits

The original Excel transcription comes from the **Department of Croatian
History / demography section, Faculty of Humanities and Social Sciences,
University of Zagreb (FFZG)**:
<https://www.ffzg.unizg.hr/pov/zavod/demografija/>. Because these are
proto-statistical sources, the compilers documented the limits of the
processing here: <https://www.ffzg.unizg.hr/pov/zavod/demografija/?q=node/8>
(summarised in `docs/methodology.md`).

**Data entry (2007-2008; results published 2009):** Nataša Štefanec (project
lead), Tomislav Bali, Branimir Brgles, Stipe Mlikotić, Damir Stanić, Andreja
Talan.

The transcription was carried out within:
- the project *"Triplex Confinium: hrvatska riječna višegraničja"*, Odsjek za
  povijest, Zavod za hrvatsku povijest, Filozofski fakultet u Zagrebu
- the compulsory course *"Hrvatska povijest u ranom novom vijeku"*, Odsjek za
  povijest, Filozofski fakultet u Zagrebu.

The original Excel file is included in this repository at
`excel/tax-lists-kampuš-adamček.xls`.

The literature most useful for place-name and location identification
included Georg Heller's three county gazetteers (*Comitatus Crisiensis*,
*Zagrabiensis*, *Varasdiensis*), Ranko Pavleš's medieval topography of the
Koprivnica–Križevci–Kalnik region (by far the largest single source of the
identifications), Tamás Pálosfalvi's *The Noble Elite in the County of
Körös (Križevci) 1400–1526*, and Pál Engel's digital atlas and settlement
database *Magyarország a középkor végén* (renewed edition Engel2021), whose
estate groupings resolved many of the remaining places. See [Literature used for place-name and
location identification](#literature-used-for-place-name-and-location-identification)
for the full list.

## Data processing

Excel file is faithful to the data from the book, but hard to compute on: several columns pack multiple
facts into one cell, values are untyped and inconsistently spelled, the
geographic hierarchy repeats on every row, and there are no stable identifiers.

**Coverage:**

- 34 census campaigns, **1495-1596**
- **12,799 entries**: 11,792 from the spreadsheet, plus 1,007 transcribed
  from the Popisi edition for lists the spreadsheet left out (1517 Križevci
  and Varaždin, 1566 Varaždin; see `data/manual/README.md`)
- 4 counties
- 4,227 raw places (1,812 after variant merging)
- 4,445 taxpayers
- tax types *dica* (land tax) and *dimnica* (hearth tax)

Each entry records a holder's parcel/estate in a place in one campaign, with
counts of taxable and abandoned *selišta* (serf-plots / hearths; Lat. *porta*,
*fumus*).

The original sheet is **11,814 rows × 15 columns** (the 15th column is empty),
one row per taxpayer holding. The columns, in Croatian, were:

`GODINA UBIRANJA POREZA` · `VRSTA I IZNOS POREZA` · `ŽUPANIJA (COMITATUS)` ·
`KOTAR PLEMIĆKOG SUCA` · `MJESTO` · `MJESTO DANAS` · `IME…` · `PREZIME…` ·
`OBITELJSKI STATUS…` · `PRVI POSJEDNIK: INSTITUCIJA, SLUŽBA` · `OSTALI
POSJEDNICI…` · `BROJ OPOREZIVIH SELIŠTA` · `BROJ NAPUŠTENIH… SELIŠTA` ·
`TITULA…`

Profiling every column surfaced the following problems.

### 1. Pre-statistical recording irregularities
These are 16th-century pre-statistical records, and the compilers' own codebook
(captured in `docs/methodology.md`) documents irregularities that no automated
process fully resolves:
- a holder may be listed with **no place**, or a place with **no holder**;
- following holders are **assumed** to belong to the last-named place;
- when several people share a group of selišta without a per-person split, the
  extras go in `other_holders`;
- a cell may list **several toponyms** for one holder/count (kept together);
- often only a first name or only a surname is given;
- widows/sons/orphans are hard to identify without archival research.

Most importantly, the compilers mark any **editorially inferred value with an
asterisk `*`** (e.g. a surname inferred from the preceding entry, or any value
the source implies but doesn't state). This repo keeps the `*` verbatim **and**
sets `tax_entries.inferred = 1` on such rows (254 rows), so inferred data can be
filtered (`WHERE inferred = 0`) rather than silently trusted. The compilers'
authoritative list of **23 processed census years** is used by `validate.py`;
one stray single-row year (`1578`) falls outside it and is flagged as a likely
typo (a second, `1675`, was corrected to 1576 from the edition).

### 2. Overloaded cells - several facts crammed into one column
Many columns mixed multiple pieces of information, which blocks filtering,
grouping and math.

| Column | Example raw value | Facts jammed together |
|---|---|---|
| Tax type + amount | `Dica-1 forinta, 25 denara` · `dimnica-8 denara` | tax type + forint rate + denar rate + free-text note |
| County | `Križevačka županija (Comitatus Crisiensis)-Provincia Dombrensis` | county name + Latin gloss + sub-division, with mixed separators `-` `/` ` / ` |
| Place | `Rachchya-oppidum` · `Pokwpye-castrum` | toponym + settlement-type qualifier (`castrum` 236×, `oppidum` 159×, `praedium`, `villicatus`, …) |
| Abandoned selišta | `desolatus-per mortem 2` · `1 desertum` | a number **and** a Latin status word |
| Modern place | `PODBREŽJE?` | modern name + an embedded `?` uncertainty marker |

**Solved** in `pipeline/02_clean_split.py`: each overloaded column is parsed
into atomic, typed fields (e.g. `tax_type`, `rate_forint`, `rate_denar`,
`rate_note`; `place_historical` + `settlement_type`; `abandoned_selista` +
`abandoned_status`). Every rule is regex-based and logged.

### 3. Dirty, untyped values
- **Trailing/duplicate whitespace** made "the same" value look distinct
  (`Dica   `, `Relicta `, `Domini  `, `Comitatus Varasdiensis `).
- **The year column held non-years**: `c, 1500` (circa, 102×), range/annotation
  notes like `NEDOSTAJE 193-197` and `Nedostaje 1517: 89-97, 105-112`, plus a
  stray `1675` (since corrected) and a lone `1578`.
- **Numbers carried inline uncertainty**: `8(?)` in the otherwise-numeric
  taxable column; halves such as `0.5` are legitimate.

**Solved** in step 2: whitespace is collapsed and Unicode NFC-normalised;
`year` is extracted as an integer with a separate `year_circa` flag and
`year_note`; numerics are coerced to REAL with explicit `taxable_uncertain` /
`modern_uncertain` flags. Anything unparseable is **logged, never dropped**
(see `data/interim/parse_issues.csv` - currently a single folio-only
annotation).

### 4. Text-encoding damage
Croatian diacritics (č/ć/ž/š/đ) were mangled in intermediate tooling. The whole
pipeline reads and writes **UTF-8** end to end, so `Križevačka županija`,
`Zagrebačka`, etc. round-trip correctly.

### 5. Heavy denormalisation & no identifiers
County, Latin gloss, judicial-district (named by its noble judge), and campaign
metadata were repeated on all 11k rows, and there were **no stable IDs** to join
or link on.

**Solved** in `03_build_dimensions.py` / `04_build_fact.py`: the data is
normalised into a **star schema** with surrogate keys - a `tax_entries` fact
table referencing dimension tables (`census_campaigns`, `counties`,
`judicial_districts`, `places`, `persons`) and controlled-vocabulary code lists
(`settlement_types`, `status_codes`, `title_codes`, `institution_codes`).

### 6. Place-name spelling variants across census years
The biggest analytical hazard. The same toponym is transliterated many ways
across decades of Latin scribes - e.g. `Petrowina` / `Pethrouyna` /
`Petthrowyna`, or the town that appears as `Zalathnok` in 1507/1513 but
`Zlathnok` in 1517. Grouping on the raw name splits one place's history into
several fragments.

**Solved** in `06_place_authority.py`, which builds a **place authority /
crosswalk**: it keeps every raw spelling but assigns each to a canonical place.
It collapses 4,227 raw places to 1,812 canonical ones using, strongest first:
manual override → identical orthographic *fold key* (a normalisation that
folds `cz→c`, `w→v`, `y→i`, `th→t`, doubled letters, etc.) → shared modern-place
name → fuzzy fold similarity (flagged for review). A guard **refuses to merge
two places with conflicting known modern names** (so Sisak ≠ Susedgrad,
Karlovec ≠ Guščerovec). Result: `Zalathnok`/`Zlathnok`/`Zalathnak` now form one
series (1507: 61 → 1513: 88 → 1517: 87 selišta).

### 7. Controlled-vocabulary spelling variants
The same institutions/titles/statuses were written many ways - editor markers
(`Episcopus Zagrabiensis)*`, `…(?)`), case (`Nobiles Campi` vs `campi`), typos
(`Strigoninesis` vs `strigoniensis`), and orthography (`…de Wereucze` vs
`…Werewcze`).

**Solved** in `07_code_authority.py`: `status_codes`, `title_codes` and
`institution_codes` keep the verbatim `code` **and** gain a `canonical` column
(same fold + fuzzy + override logic). Truncations that fold differently - e.g.
`Nobiles campi` vs `Nobiles campi Zagrabiensis` - are surfaced in
`data/interim/code_merge_suggestions.csv` and confirmed by hand; the five
spellings of the Turopolje noble commune are merged this way in
`data/manual/code_overrides.csv`.

## Verification

The structured data was spot-checked against random pages scanned from *Popisi i obračuni poreza u Hrvatskoj u XV. i XVI. stoljeću*. Transcription fidelity is **excellent**:

- **1574, doc. #91, Zamobor** (*Processus Blasii Pogledych*): all 6 entries
  matched exactly - place, holder, taxable *fumi*, and the split-out
  *"Desertati fumi 3/2"* abandoned counts.
- **1517, Slavonia list**: `Monozlo 253`, `Zylagh…Palatinus 0`, `Valpo 400`,
  `Walpho 350`, `Zwhamlaka 56`, `Rahowcza provincia 216`, `Bakowcza relicte
  47/desolati 2` - all matched, including abandoned-status parsing.
- The only apparent "miss" was a **search** using the wrong spelling: the 1517
  Zalathnok town is transcribed `Zlathnok` - present and correct, and exactly
  the kind of variant the place authority now reconciles.

## The resulting schema

**Fact table - `tax_entries`** (grain: one source row; keeps `source_row`):
campaign/county/district/place/person foreign keys, `settlement_type`,
`provincia`, `rate_forint`/`rate_denar`/`rate_note`, `family_status`, `title`,
`institution_office`, `other_holders`, `taxable_selista` (+`taxable_uncertain`),
`abandoned_selista` (+`abandoned_status`), and `inferred` (see below).

**Dimensions / lookups:** `census_campaigns`, `counties`, `judicial_districts`,
`places`, `persons` (with `normalized_name`), `settlement_types`,
`status_codes`, `title_codes`, `institution_codes`, plus the
variant-reconciliation tables `place_authority` and `place_crosswalk`, and
`place_mentions` (one row per toponym named in a place cell).

**Views:**
- `v_entries_full` - fully denormalised entries (raw values **and** the
  `*_canonical` code columns) for export/charting;
- `v_entries_authority` - entries with the variant-merged canonical place and
  its geocoded `lat`/`lon`;
- `v_burden_by_county_year` - taxable & abandoned selišta by county × year × type;
- `v_places_needing_review` - low-confidence place groups awaiting confirmation.

See `docs/data_dictionary.md` for the full column-by-column mapping and code
lists.

## Pipeline

```
pipeline/
  common.py             shared paths + whitespace/number helpers
  authority_lib.py      shared fold / fuzzy / union-find logic
  glosses.py            Latin→English glosses for the code lists
  01_extract.py         xlrd .xls  -> data/raw/tax_lists_raw.csv (verbatim)
  02_clean_split.py     split overloaded cols, type + flag, log parse issues
  03_build_dimensions.py  dedupe into dimension/lookup tables + surrogate keys
  04_build_fact.py      assemble tax_entries with foreign keys
  06_place_authority.py place variant reconciliation -> authority + crosswalk
                        (also fills lat/lon from the geocode cache)
  07_code_authority.py  code-list canonicalisation (adds `canonical` columns)
  09_person_authority.py  fill persons.normalized_name (name variant merging)
  10_place_mentions.py  split multi-toponym cells -> place_mentions table
  08_geocode.py         geocode modern_place via OSM Nominatim (network; optional,
                        cached; NOT in run_all)
  05_load_sqlite.py     apply db/schema.sql, load all CSVs, FK check
  validate.py           reconcile counts/sums, FK + coverage checks, report
  run_all.py            run the whole chain in order (01-04, 06, 07, 05, validate)
```

Every transform is traceable to the source via `source_row`, and validation
reconciles the fact-table row count and `SUM(taxable_selista)` back to the raw
extract on every run.

## Layout

```
excel/          original .xls (source of truth for the transcription)
pipeline/       the ETL steps (stdlib-only; xlrd for the one read step)
data/raw/       verbatim CSV dump of the .xls (+ source_row)
data/interim/   cleaned rows, parse_issues.csv, code_merge_suggestions.csv
data/clean/     one CSV per schema table (the CSV source of truth)
data/manual/    curation inputs: place/code/person_overrides, place_splits, geocode_cache
db/schema.sql   star-schema DDL, indexes, analysis views
db/tax_lists.sqlite   built database (rebuildable any time)
docs/           data dictionary + methodology/codebook
```

## Rebuild

Requires Python 3 and `xlrd` (`pip install xlrd`). Everything else is stdlib.

```bash
cd pipeline
python run_all.py      # extract → clean → dimensions → fact → authorities → load → validate
```

Any step also runs on its own, e.g. `python 02_clean_split.py`. Editing a file
in `data/manual/` and re-running picks up your curation.

## Query examples

```sql
-- Tax burden by county over time
SELECT * FROM v_burden_by_county_year ORDER BY year, county;

-- Abandoned/taxable ratio per campaign
SELECT year, tax_type,
       ROUND(SUM(abandoned_selista) * 1.0 /
             NULLIF(SUM(taxable_selista), 0), 3) AS abandoned_ratio
FROM v_entries_full GROUP BY year, tax_type ORDER BY year;

-- Largest holders (by taxable selišta) in 1520
SELECT surname, first_name, SUM(taxable_selista) AS selista
FROM v_entries_full WHERE year = 1520 AND surname <> ''
GROUP BY surname, first_name ORDER BY selista DESC LIMIT 20;

-- One place's selišta over time, spelling variants merged
SELECT place_canonical, year, SUM(taxable_selista) AS selista
FROM v_entries_authority WHERE place_canonical = 'Zalathnok'
GROUP BY year ORDER BY year;

-- Institutions aggregated by canonical form (spelling variants merged)
SELECT institution_canonical, COUNT(*) AS n
FROM v_entries_full WHERE institution_canonical <> ''
GROUP BY institution_canonical ORDER BY n DESC LIMIT 20;

-- Groups still needing human confirmation
SELECT * FROM v_places_needing_review;
SELECT code, canonical FROM institution_codes WHERE needs_review = 1;

-- Strict analysis: exclude editorially-inferred (*) rows
SELECT COUNT(*) FROM v_entries_full WHERE inferred = 0;

-- Mapping: taxable selišta per geocoded location in 1517
SELECT place_canonical, place_modern, lat, lon, SUM(taxable_selista) AS selista
FROM v_entries_authority WHERE year = 1517 AND lat IS NOT NULL
GROUP BY authority_id ORDER BY selista DESC;

-- A family's holdings, spelling variants of the name merged
SELECT person_normalized, SUM(taxable_selista) AS selista
FROM v_entries_full WHERE person_normalized = 'Alapy' GROUP BY person_normalized;

-- Toponym-level search: every place cell naming this toponym (alone or grouped)
SELECT DISTINCT p.historical_name
FROM place_mentions m JOIN places p ON p.place_id = m.place_id
WHERE m.toponym LIKE '%Thewkowcz%';
```

## Visualizations

`web/` is a self-contained, web-deployable static site (see `web/README.md`):
`index.html` is the landing page, linking to three interactive, database-built
views:

- **Maps** (`map.html`) - six tabs, all driven by the year slider (or play
  button) over the 23 campaigns, with today's county borders and the
  Sava/Drava/Mura/Kupa rivers for context. Marker area = tax base; ring or fill
  colour = how confident the location is (green / yellow / red; the **Show
  certainty** checkbox turns this off and draws everything green).
  Un-geocoded places are scattered around their county town. Located places
  within 150 m of each other count as one spot, with one label naming them all:
  those of the same certainty share a marker, the others are set slightly apart.
  Clicking a place
  and opening **Why here** shows the reason for its pin, the literature behind
  it and its historical spellings, or says that no literature is recorded.
  - *Taxable selišta* - the taxable *selišta* of each place (the county tax
    base collapses across the century: Križevci ~18,000 in 1507, under 100 by
    1596).
  - *Abandoned selišta* - places recorded as burned, Turk-ravaged, deserted
    or depopulated by death, one glyph per cause.
  - *Change* - gain or loss of taxable *selišta* between the slider year and a
    year chosen in the options card (top right of the map).
  - *Holders* - who held the *selišta*: one icon per holder group (parish
    clergy, bishops, chapters, monastic orders, crown, officials, towns,
    nobles); optional settlement-type badges (castle, market town, ...).
  - *Density* - a smoothed 12 km kernel of taxable or abandoned *selišta*,
    one scale for all years.
  - *Coverage* - places listed in the chosen year, coloured by how many of
    their county's lists they appear in.
  Legends show counts for the active year; clicking a marker gives the
  place's entries.
- **Charts** (`charts.html`) - four tabs: *County trends* (taxable and
  abandoned share by county), *Abandonment causes* (by year), *Holders &
  widows* (holder groups, plus widow/heir/orphan households) and *Data
  quality* (located places by confidence tier, and which county has a list in
  which campaign).
- **Browse** (`explorer.html`) - filter, sort and export all 12,799 entries.

Rebuild the database-driven pages with `python web/build_web.py` and
`python web/build_explorer.py`; deploy via the GitHub Pages workflow
(`.github/workflows/pages.yml`) or any static host.

## Curating the merges

Automatic variant merging is high-precision but not infallible, so low-
confidence groups are flagged `needs_review = 1` and are fully editable:

- **Places** → `data/manual/place_overrides.csv` (and `place_splits.csv` to move single entries off a mixed spelling)
- **Code lists** → `data/manual/code_overrides.csv`

An override both *merges* items the algorithm kept apart and *splits* items it
wrongly joined, and it always wins. See `data/manual/README.md` for the format
and worked examples, then re-run `python pipeline/run_all.py`.

## Literature used for place-name and location identification

**Primary:**
- Pál Engel, *Magyarország a középkor végén. Digitális térkép és adatbázis
  a középkori Magyar Királyság településeiről* (CD-ROM, Budapest, 2001;
  renewed edition "Engel2021", ELTE BTK / HUN-REN BTK TTI)
- Éva B. Halász & Suzana Miljan (eds.), *Diplomatarium comitum terrestrium
  Crisiensium (1274–1439)*, Subsidia ad historiam medii aevi Hungariae
  inquirendam 6 (Budapest–Zagreb, 2014)
- Georg Heller, *Comitatus Crisiensis* (Die historischen Ortsnamen von
  Ungarn, Serie A, Band 10, München 1978)
- Georg Heller, *Comitatus Zagrabiensis* A–L (Band 11/1, München 1980) and
  M–Z (Band 11/2, München 1980) (Die historischen Ortsnamen von Ungarn)
- Georg Heller, *Comitatus Varasdiensis* (Die historischen Ortsnamen von
  Ungarn, Serie A, Band 8, München 1977)
- Georg Heller, *Comitatus Veroecensis* (Die historischen Ortsnamen von
  Ungarn, Band 6, München 1976; consulted in Google Books snippets)
- Magyar Nemzeti Levéltár Országos Levéltára, Diplomatikai Levéltár
  (DL) charter regests, searchable via Hungaricana
  (archives.hungaricana.hu, *Oklevelek*)
- Ferenc Ördög (ed.), *Helynévmutató Csánki Dezső történelmi földrajzához*
  (Budapest, 2002)
- Tamás Pálosfalvi, *The Noble Elite in the County of Körös (Križevci)
  1400–1526* (Research Centre for the Humanities, Institute of History,
  Budapest, 2014)
- Ranko Pavleš, *Križevački, kalnički i vrbovečki kraj u srednjem vijeku*
  (Hrvatska akademija znanosti i umjetnosti / Povijesno društvo Križevci,
  2022)
- Ranko Pavleš, *Podravina u srednjem vijeku. Povijesna topografija
  srednjovjekovne Gornje Komarnice (ludbreška, koprivnička i đurđevečka
  Podravina)* (Meridijani, Koprivnica, 2013)

**Secondary:**
- Josip Adamček, *Agrarni odnosi u Hrvatskoj od sredine XV do kraja XVII
  stoljeća* (Zagreb, 1980)
- Stanko Andrić, "Srednjovjekovna crkva sv. Mihaela u Donjem Miholjcu", in
  *Donji Miholjac od XI. do XX. stoljeća*, ed. Stanko Andrić (Slavonski Brod,
  2010)
- Stanko Andrić, "Podgorje Papuka i Krndije u srednjem vijeku: prilozi za
  lokalnu povijest (prvi dio)", *Scrinia Slavonica* 8 (2008), 55–112
- Stanko Andrić, "Slavonska srednjovjekovna parahidronimija", in *Oranica je
  rodila mene: zbornik Stipe Damjanovića*, ed. Milica Lukić & Mateo Žagar
  (Filozofski fakultet Osijek, 2019)
- Nikolina Antonić, "Nacrt povijesnog i prostornog razvoja srednjovjekovnog
  vlastelinstva Želin u 13. i 14. stoljeću", *Zbornik Odsjeka za povijesne
  znanosti HAZU* 39 (2021), 23–70
- Dragan Damjanović, "Historicističke obnove crkve Svete Ane u Donjoj
  Vrijeski", *Scrinia Slavonica* 9 (2009), 125–160
- Branko Begović (ed.), *Općina Veliki Grđevac: monografija* (Općina Veliki
  Grđevac, 2019)
- Branko M. Begović Bego, *Pitomača kroz prošlost 1* (Pitomača, 2015)
- Ozren Blagec, "Baltazar Alapić – slavonski podban i gospodar Velikog
  Kalnika", *Cris* XIX/1 (2017)
- Ivan Bojničić, "Kraljevske darovnice, odnoseće se na Hrvatsku. Iz
  kraljevskih registraturnih knjiga 'Libri Regii'", *Vjesnik Kr.
  hrvatsko-slavonsko-dalmatinskog zemaljskog arkiva* 7 (1905), 178 ff.,
  237 ff.
- Josip Bösendorfer, *Crtice iz slavonske povijesti* (Osijek, 1910)
- Branimir Brgles, "Kratki uvod u kasnosrednjovjekovnu zagrebačku
  toponimiju", *Kaj* 51, 5–6 (2018), 45–58
- Josip Buturac, "Popis župa zagrebačke biskupije 1334. i 1501. godine",
  *Starine* (HAZU) 59 (1984), 43–108
- Robert Čimin, "Srednjovjekovno naselje Petrovac kod Virovitice", *Podravina*
  20/39 (2021), 203–216
- Dezső Csánki, *Magyarország történelmi földrajza a Hunyadiak korában*, II.
  *Somogy vármegye* (Budapest, 1894)
- Vlatka Dugački & Krešimir Regan, "Rod Talovaca ili Talovačkih i njihova
  ostavština u Bjelovarsko-bilogorskoj županiji", *Radovi Zavoda za
  znanstvenoistraživački i umjetnički rad HAZU u Bjelovaru* 12 (2018), 139–157
- Metod Hrg, "Ubikacija nekih župa zagrebačke biskupije iz XIV. stoljeća",
  *Croatica Christiana Periodica* 1 (1977), 47–61
- Ratko Ivanušec & Marija Mihaljević, "Lokaliteti križarskih utvrda Račeša,
  Cage–Lješnica, Sv. Ivan Trnava (Gornji Bogićevci)", *Godišnjak zaštite
  spomenika kulture Hrvatske* 39 (2016)
- Ana Jaklinović, *Topografija Vrbovca i okolice do 1400. godine* (Master's
  thesis, Filozofski fakultet u Zagrebu, 2018)
- Maja Katušić (ed.), "Regesti isprava 16. stoljeća iz Arhiva Hrvatske
  akademije znanosti i umjetnosti" (8-part series), *Zbornik Odsjeka za
  povijesne znanosti Zavoda za povijesne i društvene znanosti HAZU* 25–32
  (2007–2014)
- Vjekoslav Klaić, "Topografske sitnice", *Vjesnik Arheološkog muzeja u
  Zagrebu* 9/1 (1907), 185–193
- Vjekoslav Klaić, "Popis ratne daće u Slavoniji godine 1543", *Vjesnik Kr.
  hrvatsko-slavonsko-dalmatinskog zemaljskog arkiva* 9 (1907), 74–94
- Pavao Krmpotić, "Povijesna toponimija Turopolja", *Folia Onomastica
  Croatica* 34 (2025), 59–82
- Franjo Pajur, "Rakovec (Rokonuk) kao središnji posjed okolice", *Kaj*
  XLIX, 3–4 (2016), 87–116
- Géza Pálffy, "Izvanredan izvor o zemljopisnim znanjima ugarsko-hrvatske
  političke elite 16. stoljeća", *Scrinia Slavonica* 14 (2014), 9–39
- Ranko Pavleš, "Osobine popisa župa u Podravini", *Podravina* 2/4 (2003),
  75–99
- Ranko Pavleš, "Topografija dvaju posjeda križničkih redova u dolini
  Glogovnice", *Cris* VII/1 (2005)
- Ranko Pavleš, "Četiri posjeda u srednjovjekovnom kalničkom kotaru uz
  potok Koprivnicu", *Cris* VIII/1 (2006), 5–13
- Ranko Pavleš, "Srednjovjekovna topografija Cirkvene, Žabna i njihove
  okolice", *Cris* XI/1 (2009), 17–29
- Ranko Pavleš, "Područje koprivničko-križevačke županije u odnosu na
  granice tijekom srednjeg i ranog novog vijeka", *Podravina* VII/14 (2008),
  5–14
- Ranko Pavleš, "Srednjovjekovni Čvrstec i naselja u njegovoj okolini",
  *Cris* (2008/2009), 130–140
- Ranko Pavleš, "Procjena centraliteta naselja Podravine u kasnom
  srednjem vijeku", *Podravina* VIII/16 (2009), 29–40
- Ranko Pavleš, "Pokušaji prikaza koprivničkih srednjovjekovnih i
  ranonovovjekovnih utvrda", *Podravina* IX/17 (2010), 53–85
- Ranko Pavleš, "Prirodni i društveni okoliš srednjovjekovnog kotara
  Komarnice iskazan kroz toponime", *Podravina* 10/20 (2011), 8–23
- Ranko Pavleš, "Područje današnje Općine Sveti Petar Orehovec u srednjem
  vijeku", *Cris* XIII/1 (2011), 164–193
- Ranko Pavleš, "Vlastelinstvo Bednja i posjed Kapela u srednjem vijeku",
  *Podravina* 11/21 (2012), 5–16
- Ranko Pavleš, "Kaštel Guščerovec i međašenje između Vrbovca i Gradeca",
  *Cris* XVI/1–2 (2014), 38–42
- Ranko Pavleš, "Srednjovjekovni posjedi uz gornje tokove Velike i
  Komarnice", *Podravina* 13/26 (2014), 136–148
- Ranko Pavleš, "Vlastelinstvo Grabovnik (Gorbonok): prilog za poznavanje
  povijesti Kloštra Podravskog", *Podravina* 40 (2014), 29–42
- Ranko Pavleš, "Gordova i Kontovec – dva srednjovjekovna vlastelinstva na
  području Grubišnog Polja", *Zbornik Janković* 3 (2018)
- Ranko Pavleš, "750 godina Koprivnice – prvi spomen Koprivnice 1272.
  godine i što je bilo prije i poslije njega", *Podravina* 21/42 (2022),
  5–26
- Ranko Pavleš, "Prekodravlje u srednjem vijeku", *Podravina* 22/43 (2023),
  50–61
- Ranko Pavleš, "Tri srednjovjekovna posjeda s južne strane Bilogore:
  Bešenov sv. Benedikt, Račica i Gotalovec", *Zbornik Janković* 8–9 (2024)
- Ranko Pavleš, "Srednjovjekovno vlastelinstvo Rača i posjed
  Sasovec/Tomaševec izdvojen iz njega", *Zbornik Janković* 10 (2025)
- Ivan Peklić, "Posjed Dijankovec od 14. do kraja 18. stoljeća", *Cris* 7/1
  (2005), 105–112
- Frigyes Pesty, *Az eltűnt régi vármegyék* I (Budapest, 1880)
- Hrvoje Petrić, *Selo Đelekovec: prilozi povijesti okoliša, društvene i
  gospodarske povijesti* (Meridijani, 2008)
- Hrvoje Petrić, "O posjedima obitelji Brodarić (s posebnim osvrtom na
  stariju povijest Jerešina/Herešina)", *Podravina* 9/18 (2010), 5–16
- Kristina Rupert, *Topografija Požeške županije do 1526. godine*
  (Diplomski rad, Filozofski fakultet u Zagrebu, 2013; mentor Neven Budak)
- Iva Salopek Bogavčić, *Na tragu imena – Putevima povijesnih toponima
  Zapadne Posavine* (Izvor, Zagreb, 2nd ed., 2022)
- Stjepan Sekereš, "Antroponimija i toponimija Vuke i okolnih sela",
  *Hrvatski dijalektološki zbornik* 3 (1973), 319–331
- Stjepan Sekereš, "Antroponimija i toponimija Virovitice i okolice",
  *Hrvatski dijalektološki zbornik* 3 (1973), 333–368
- Stjepan Sekereš, "Antroponimija i toponimija slavonske Podravine",
  *Hrvatski dijalektološki zbornik* 3 (1973), 369–465
- Jakov Stipišić & Miljen Šamšalović, "Isprave u arhivu Jugoslavenske
  akademije (nastavak do 1526. godine)", *Zbornik Odsjeka za povijesne
  znanosti Zavoda za povijesne i društvene znanosti HAZU* 5 (1963), 533–578
- Ferdo Šišić, *Županija virovitička u prošlosti* (Osijek, 1896)
- György Timár (ed.), *Királyi Sziget. Szigetvár várgazdaságának iratai
  1546–1565* (Baranya török kori forrásai 1, Pécs, 1996)
- Milan Vrbanus, "Toponimija našičkog vlastelinstva prema izvorima iz prve
  četvrtine 18. stoljeća", *Povijesni prilozi* 21 (2002), 99–120
- Kanonske vizitacije zagrebačke biskupije (unpublished parish visitation
  protocols)

**Modern coordinates:** OpenStreetMap / Nominatim (`pipeline/08_geocode.py`),
cached in `data/manual/geocode_cache.csv`.

## Known limitations & next steps

- **Geocoding** - done: `place_authority.lat` / `lon` are filled from
  `modern_place` via OSM Nominatim (`08_geocode.py`). Matches are accepted only
  inside the counties the lists cover (so a same-name place elsewhere in Croatia
  is rejected, not mis-mapped), and several query variants are tried per name.
  After the manual identification passes (Heller, Engel, Buturac and others),
  1,773 of 1,812 authorities are located, making **12,664 of 12,799 entries
  (98%) mappable** via `v_entries_authority`; all coordinates lie within the
  covered region. The remaining 39 authorities have no convincing
  identification; names Nominatim missed are listed in
  `data/manual/geocode_cache.csv` with an empty `lat` for hand-filling, and a few
  are pinned by hand with `source=manual` (e.g. Dolac = hist. Opatovina abbey).
- **Person authority** - done: `persons.normalized_name` merges spelling
  variants of a name (4,445 persons -> 3,700 normalized; 574 names had
  variants), exposed as `person_normalized` in `v_entries_full`. This normalises
  the *name*; disambiguating widows/heirs (compilers' notes 7-8) still needs
  archival research and can't be automated.
- **Multi-toponym cells** - done: `place_mentions` splits cells that name
  several toponyms (compilers' note 5) into one row per toponym (4,620 mentions;
  602 cells named >1), enabling the toponym-level search the compilers' own site
  supports.
- **Judge-name / provincia / abandoned_status variants** - minor (7 / 2 / 3
  groups); the same fold technique would reconcile them if wanted.
- **Un-glossed code terms** - most `institution_codes.english` entries are still
  blank; the book is the authority for filling them.
- **Review backlog** - ~236 place groups and a set of code groups carry
  `needs_review = 1` for optional human confirmation.

Provenance: the `.xls` is the source of truth for the transcription; the
book is the authority for ambiguous coding and was used to verify the data.
