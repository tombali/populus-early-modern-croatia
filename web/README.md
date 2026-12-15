# Web visualizations

Interactive views of the tax-list data:

- **Home** (`index.html`) — static landing page: what the project is, links to
  the three views below (Maps, Charts, Browse). Hand-maintained, no build step.
- **How to** (`howto.html`) — hand-edited guide to the three views with worked
  examples (counts quoted there were checked against Browse; recheck after a data change).
- **Maps** (`map.html`) — year-by-year maps with six tabs: taxable selišta,
  abandoned selišta (a glyph per cause), change between two lists, holders (an
  icon per holder group), density and coverage.
- **Charts** (`charts.html`) — four tabs of hand-rolled SVG charts (`js/charts.js`):
  county trends, abandonment causes, holders & widows, data quality.
- **Browse** (`explorer.html`) — filter and export all 12,799 entries from `v_entries_full`

Static HTML with CSS/JS in `css/` and `js/`. Census data is inlined at rebuild
time; no external tiles, fonts or network calls.

## Source files

| File | Role |
|------|------|
| `index.html` | Home page — hand-edited directly, not generated |
| `css/home.css` | Home page styles |
| `howto.html` / `css/howto.css` | How-to page — hand-edited directly, not generated |
| `template.html` | Map shell → `build_web.py` → `map.html` |
| `js/map.js` / `css/map.css` | Map UI logic (a registry of views) / page styles |
| `charts_template.html` | Charts shell → `build_web.py` → `charts.html` (no map geometry inlined) |
| `js/charts.js` / `css/charts.css` | The four chart tabs (hand-rolled SVG) / chart styles |
| `explorer_template.html` | Browse shell → `build_explorer.py` → `explorer.html` |
| `js/explorer.js` / `css/explorer.css` | Browse UI logic / page styles |
| `css/common.css` | Shared theme, header, chrome |
| `geo.json` | County borders + rivers (optional map context) |

## Rebuild

After pipeline or database changes:

```bash
python web/build_web.py         # maps → map.html, charts → charts.html
python web/build_explorer.py    # browse → explorer.html
```

Only the Python standard library is required (`sqlite3`, `json`). `build_web.py`
computes each place's map position and confidence tier, the per-year burden, and
the county trends, then inlines them into `template.html` — along with the map
context geometry from `geo.json` if present. Edit `js/map.js` directly for UI
changes; no rebuild needed unless data changed.

**Map context geometry** (county borders + the Sava/Drava/Mura/Kupa rivers) is
cached in `geo.json` and committed, so a normal rebuild needs no network. To
refresh it from OSM Nominatim (borders) and Overpass (rivers):

```bash
python web/fetch_geo.py --force
```

## View locally

Because browsers block `file://` for some features, serve the folder:

```bash
python -m http.server 8137 --directory web
# then open http://127.0.0.1:8137/index.html (home), …/map.html, or …/explorer.html
```

(Opening `index.html` directly also works in most browsers.)

## Deploy to the web

Deploy the whole `web/` folder (`index.html`, `map.html`, `charts.html`, `explorer.html`,
`js/`, `css/`, `geo.json`):

- **GitHub Pages**: the workflow in `.github/workflows/pages.yml` rebuilds and
  publishes `web/` on every push to `main`. Enable Pages → "GitHub Actions" in
  the repo settings once.
- **Netlify / any static host / S3**: upload the `web/` directory.

## Reading the map

- **Marker area** ∝ taxable *selišta* that census year.
- **Marker shape is a local-dev debug aid**, off by default (every marker is
  a circle). Append `?debug` to the URL to turn it on and get
  shape-per-historical-county markers instead — ● Zagreb · ■ Križevci ·
  ▲ Varaždin · ◆ Virovitica. County membership is always available via the
  layer-panel checkboxes regardless of mode.
- **Marker colour = how confident the location is** — 🟢 exact geocode ·
  🟡 geocoded but the modern identification is uncertain/fuzzy · 🔴 no
  coordinates, so the place is scattered around its **county town**.
  The **Show certainty** checkbox (on by default) switches this off: every place
  is then drawn in the same green.
- **Click a marker** for its details. **Why here** in that popup gives the
  reason for the pin, the literature cited, and the historical spellings; where
  none is recorded it says so. The data come from `web/evidence.py` and the
  curation files described in `data/manual/README.md`.
- Today's **county borders** and the **Sava / Drava / Mura / Kupa** rivers are
  drawn for geographic context (from OpenStreetMap, embedded — no live map
  tiles).
- Use the **year slider** (or ▶) to step through the 23 census campaigns; the
  theme button toggles light/dark.
- **Tabs** (next to the title) switch the map; the slider's years follow the
  tab (e.g. Abandoned selišta has only the 17 years with a status). Legends
  show counts for the active year.
- **Tab options** (Change: year to compare with; Holders: settlement-type
  badges; Density: metric) sit in a card at the map's top right, left of the
  zoom buttons.
- **Holders** shows the largest holder group per place as an icon (cross =
  parish clergy, mitre = bishops, columns = chapters, hooded figure = monastic
  orders, crown, document = officials, tower = towns, shield = nobles; a small
  grey dot = unnamed individuals). The legend checkboxes hide groups.
- **Charts page** tabs are linked by hash (`charts.html#c-trends`, `#c-causes`,
  `#c-holders`, `#c-places`).
