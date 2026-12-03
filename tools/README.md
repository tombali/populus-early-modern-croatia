# tools/ — red-hunting plumbing

Two stdlib-only helpers that collapse the repetitive "locate an unlocated place"
loop into single calls. Both reuse the pipeline's own `fold` / `geocode_key`
(via `sys.path` into `pipeline/`) so their matching is identical to step 06.

## resolve.py — verify → geocode → apply → rebuild, in one call

Replaces the manual loop of editing `place_overrides.csv` + `geocode_cache.csv`
by hand and then running `06 → 05 → validate → build_web` and eyeballing the red
count. **It verifies after the rebuild that each place actually attached its
coordinate** — the geocode-cache key match fails silently otherwise.

```bash
# List remaining reds (tax-sorted), with the place_id to feed back in:
python tools/resolve.py reds                     # all counties
python tools/resolve.py reds --county 2 --holders

# Apply resolutions from JSON (one object or a list), then rebuild + verify:
python tools/resolve.py apply --json res.json
python tools/resolve.py apply --json res.json --dry-run    # validate + preview only
python tools/resolve.py apply --json res.json --no-build   # write CSVs, skip rebuild
```

Resolution object (see the module docstring for all fields):

```json
{"place_ids": [2164, 2167, 2165], "group_key": "mirkovec_c2",
 "modern_place": "Mirkovec", "lat": 46.031, "lon": 16.287,
 "needs_review": 1, "note": "Heller Comitatus Varasdiensis: mit Mirkovec erwähnt"}
```

- `modern_place` and `canonical_name` must **not** contain commas
  (`geocode_key` drops everything after the first comma).
- Omit `lat`/`lon` to reuse an existing `geocode_cache` pin for that
  `(county, modern_place)`.
- Multiple `place_ids` sharing a `group_key` merge into one authority.
- Validation blocks the **whole batch** on any bad row (missing place_id,
  cross-county merge, comma, no coordinate + no existing pin).

## corpus_index.py — persistent, word-boundary corpus search

Indexes `sources/corpus/*.txt` once into `sources/corpus/index.sqlite`
(git-ignored) and matches on **folded whole words**, so the space-stripped
substring noise (`nasena` matching "da**nas se na**lazi") is gone. A full-county
sweep runs in well under a second instead of re-reading ~15 MB per script.

```bash
python tools/corpus_index.py build            # (re)build after corpus changes
python tools/corpus_index.py search "Nassenyna"                 # one term
python tools/corpus_index.py search "Petrowcz" --mode contains  # widen
python tools/corpus_index.py sweep --county 2 --hits-only       # all reds vs corpus
python tools/corpus_index.py sweep --county 1 --holders         # + holder-surname search
```

`--mode word` (default) is highest precision; `prefix` / `contains` widen it.
Rebuild the index whenever a corpus file is added or re-OCR'd.

## reocr_heller.py — local re-OCR of a scanned Heller gazetteer PDF

Not stdlib-only (needs PyMuPDF `fitz` + a local Tesseract 5 install with
hrv+deu traineddata) — this is a one-off digitization tool, not part of the
red-hunting loop above. Renders each PDF page to a PNG, OCRs it with
Tesseract, and splits the resulting word boxes into the gazetteer's
head/body columns by detecting whitespace gaps in the page rather than
hardcoded pixel thresholds, so it should generalize to the other Heller
volumes (`heller_zagrabiensis_a_l.txt` / `_m_z.txt`) if they ever need
re-OCRing too.

```bash
# One-time setup: copy hrv/deu/eng/osd .traineddata AND the tesseract
# configs/ dir (needed for `tsv` output) into tools/tessdata/ (git-ignored).

python tools/reocr_heller.py all --pdf "PATH\Heller-Comitatus-Crisiensis.pdf" \
    --out sources/corpus/heller_comitatus_crisiensis_v2.txt
python tools/reocr_heller.py verify --old sources/corpus/heller_comitatus_crisiensis.txt \
    --new sources/corpus/heller_comitatus_crisiensis_v2.txt
```

Also used to OCR the actual Adamček & Kampuš *Popisi i obračuni poreza* edition
(`sources/corpus/popisi_adamcek_kampus.txt`) that Heller's own `(Popisi N)`
citations point at. That PDF scans two printed pages per leaf, so `assemble`
takes `--two-up` (split each leaf at its column gutter into two pages) and
`--page-offset` (printed_left_page = offset + 2*(leaf_index-1), 1-based
leaf_index) so markers line up with the book's own page numbers instead of
PDF leaf index -- calibrate the offset against a few known printed page
numbers before running the full book:

```bash
python tools/reocr_heller.py all --pdf "PATH\popisi-i-obracuni...pdf" \
    --out sources/corpus/popisi_adamcek_kampus.txt --two-up --page-offset -38
```

`all` is `extract-images` + `ocr` + `assemble`; each stage can also be run
standalone (and accepts `--pages 1,3,70-75` for a fast sample) since the
column-detection logic is the part most likely to need iterating on without
re-rendering/re-OCRing all 140 pages. `verify` compares marker/line counts
and a search term's hit count (default `Popisi`, plus a known decoy to
check is gone) between an old and new corpus text file. Rename the output
into place over the original and rerun `corpus_index.py build` once
satisfied; results are noisy scan-of-a-photocopy OCR either way, don't
expect a dramatic accuracy jump from a redo.
