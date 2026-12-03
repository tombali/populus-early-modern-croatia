"""reocr_heller.py -- clean local re-OCR of a scanned Heller gazetteer PDF.

The existing sources/corpus/heller_comitatus_crisiensis.txt was produced by a
now-deleted ad-hoc script with undocumented, hardcoded column-split
thresholds, and has at least one confirmed misread ("Porisi" for "Popisi" on
p.3). This redoes it from scratch with a data-driven column/gutter detector
instead of fixed pixel thresholds, so it generalizes to other Heller volumes
(heller_zagrabiensis_*) too.

Pipeline (each stage cached on disk so a column-logic tweak doesn't force a
full re-render/re-OCR):

  extract-images  PDF page -> PNG (fitz, grayscale, --dpi)
  ocr             PNG -> TSV word boxes (tesseract hrv+deu --psm 3)
  assemble        TSV -> plain text, columns split by density-gap detection,
                  "===== [p.N] =====" markers preserved for corpus_index.py.
                  Pass --two-up when a scanned leaf holds two printed pages
                  side by side and you need markers keyed to the printed
                  page numbers (e.g. to cross-reference citations from
                  another source) rather than one marker per PDF leaf;
                  --page-offset sets printed_left_page = offset + 2*(leaf-1).
  verify          compare an old vs new corpus text file (marker/line counts,
                  a search term's hit count, citation-string diff)
  all             extract-images + ocr + assemble in one call

Not pipeline/ (stdlib-only rule doesn't apply here) -- needs PyMuPDF (`fitz`)
and a local Tesseract 5 install with hrv+deu traineddata.

Usage
-----
  python tools/reocr_heller.py extract-images --pdf PATH [--pages 1,3,70-75] [--dpi 400] [--force]
  python tools/reocr_heller.py ocr             --pdf PATH [--pages ...] [--force]
  python tools/reocr_heller.py assemble        --pdf PATH [--pages ...] --out OUT.txt
  python tools/reocr_heller.py all             --pdf PATH --out OUT.txt [--pages ...] [--dpi 400]
  python tools/reocr_heller.py verify          --old OLD.txt --new NEW.txt [--term Popisi] [--decoy Porisi]
"""
import argparse
import csv
import os
import re
import subprocess
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
WORK = HERE / "_reocr_work"

TESSERACT_EXE = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
REPO_TESSDATA = HERE / "tessdata"
FALLBACK_TESSDATA = Path(
    r"C:\Users\tomis\AppData\Local\Temp\claude\tessdata")

PAGE_MARKER = "===== [p.{n}] ====="
PAGE_MARKER_RE = re.compile(r"=====\s*\[p\.?\s*(\d+)\]\s*=====")


def tessdata_dir():
    if REPO_TESSDATA.is_dir() and any(REPO_TESSDATA.glob("*.traineddata")):
        return REPO_TESSDATA
    if FALLBACK_TESSDATA.is_dir():
        print(f"warning: using ephemeral tessdata at {FALLBACK_TESSDATA} "
              f"(copy its .traineddata files into {REPO_TESSDATA} for a "
              f"stable setup)", file=sys.stderr)
        return FALLBACK_TESSDATA
    sys.exit(f"no tessdata found in {REPO_TESSDATA} or {FALLBACK_TESSDATA}")


def slug_of(pdf_path):
    stem = Path(pdf_path).stem.lower()
    return re.sub(r"[^a-z0-9]+", "-", stem).strip("-")


def work_dirs(pdf_path):
    base = WORK / slug_of(pdf_path)
    return base, base / "images", base / "tsv"


def parse_pages(spec, total):
    if not spec:
        return list(range(1, total + 1))
    pages = set()
    for part in spec.split(","):
        part = part.strip()
        if "-" in part:
            a, b = part.split("-")
            pages.update(range(int(a), int(b) + 1))
        else:
            pages.add(int(part))
    return sorted(p for p in pages if 1 <= p <= total)


def page_count(pdf_path):
    import fitz
    with fitz.open(pdf_path) as doc:
        return doc.page_count


# ---------------------------------------------------------------- extract-images

def cmd_extract_images(args):
    import fitz
    base, images_dir, _ = work_dirs(args.pdf)
    images_dir.mkdir(parents=True, exist_ok=True)
    doc = fitz.open(args.pdf)
    pages = parse_pages(args.pages, doc.page_count)
    mat = fitz.Matrix(args.dpi / 72, args.dpi / 72)
    done = 0
    for n in pages:
        out = images_dir / f"page_{n:03d}.png"
        if out.exists() and not args.force:
            continue
        pix = doc[n - 1].get_pixmap(matrix=mat, colorspace=fitz.csGRAY)
        pix.save(str(out))
        done += 1
    doc.close()
    print(f"rendered {done}/{len(pages)} page(s) -> {images_dir}")
    return 0


# --------------------------------------------------------------------------- ocr

def cmd_ocr(args):
    base, images_dir, tsv_dir = work_dirs(args.pdf)
    tsv_dir.mkdir(parents=True, exist_ok=True)
    env = os.environ.copy()
    env["TESSDATA_PREFIX"] = str(tessdata_dir())
    total = page_count(args.pdf)
    pages = parse_pages(args.pages, total)
    done, failed = 0, []
    for n in pages:
        img = images_dir / f"page_{n:03d}.png"
        if not img.exists():
            print(f"skip p.{n}: no image, run extract-images first", file=sys.stderr)
            continue
        outbase = tsv_dir / f"page_{n:03d}"
        if (outbase.with_suffix(".tsv")).exists() and not args.force:
            continue
        proc = subprocess.run(
            [TESSERACT_EXE, str(img), str(outbase), "-l", "hrv+deu", "--psm", "3", "tsv"],
            env=env, capture_output=True, text=True)
        if proc.returncode != 0:
            failed.append(n)
            print(f"tesseract failed on p.{n}: {proc.stderr.strip()}", file=sys.stderr)
        else:
            done += 1
    print(f"ocr'd {done}/{len(pages)} page(s) -> {tsv_dir}"
          + (f" ({len(failed)} failed: {failed})" if failed else ""))
    return 1 if failed else 0


# --------------------------------------------------------------------- assemble

def parse_tsv(path):
    """Return (page_width, page_height, words); words = list of dicts."""
    page_w = page_h = 0
    words = []
    with open(path, encoding="utf-8") as fh:
        reader = csv.reader(fh, delimiter="\t", quoting=csv.QUOTE_NONE)
        header = next(reader, None)
        if not header:
            return 0, 0, []
        idx = {name: i for i, name in enumerate(header)}
        for row in reader:
            if len(row) < len(header):
                continue
            level = row[idx["level"]]
            if level == "1":
                page_w = int(row[idx["width"]])
                page_h = int(row[idx["height"]])
                continue
            if level != "5":
                continue
            text = row[idx["text"]].strip()
            if not text:
                continue
            words.append({
                "left": int(row[idx["left"]]),
                "top": int(row[idx["top"]]),
                "width": int(row[idx["width"]]),
                "height": int(row[idx["height"]]),
                "text": text,
                "block": row[idx["block_num"]],
                "par": row[idx["par_num"]],
                "line": row[idx["line_num"]],
            })
    return page_w, page_h, words


def _density_gaps(spans, lo, hi, bin_px=20):
    """spans: list of (center_x, width). Return list of (gap_start, gap_end)
    in the same coordinate space as lo/hi, for bins whose weight is ~0."""
    n_bins = max(1, int((hi - lo) / bin_px) + 1)
    density = [0.0] * n_bins

    def bin_of(x):
        b = int((x - lo) / bin_px)
        return max(0, min(n_bins - 1, b))

    for cx, w in spans:
        density[bin_of(cx)] += w
    maxd = max(density) if density else 0
    if maxd <= 0:
        return []
    thresh = 0.03 * maxd
    gaps = []
    i = 0
    while i < n_bins:
        if density[i] <= thresh:
            j = i
            while j < n_bins and density[j] <= thresh:
                j += 1
            gaps.append((lo + i * bin_px, lo + j * bin_px))
            i = j
        else:
            i += 1
    return gaps


def detect_bands(words, page_width):
    """Return (bands, layout_label, n_left). bands = ordered list of (x0, x1)
    left to right, each meant to be read top-to-bottom as one column of
    text. n_left = how many of the leading bands belong to the left half of
    a 2-up spread (None if the page wasn't split into halves at all, e.g.
    a title/blank/single-column page) -- used to separate the two printed
    pages on one scanned leaf."""
    if not words:
        return [(0, page_width)], "empty", None

    spans = [(w["left"] + w["width"] / 2, w["width"]) for w in words]
    min_gap = max(40, 0.015 * page_width)

    whole_gaps = [(a, b) for a, b in _density_gaps(spans, 0, page_width)
                  if b - a >= min_gap]
    gutter = None
    for a, b in whole_gaps:
        mid = (a + b) / 2
        if 0.35 * page_width <= mid <= 0.65 * page_width:
            if gutter is None or (b - a) > (gutter[1] - gutter[0]):
                gutter = (a, b)

    if gutter is None:
        return [(0, page_width)], "1col", None

    halves = [(0, gutter[0]), (gutter[1], page_width)]
    bands, labels = [], []
    n_left = None
    for half_i, (h_lo, h_hi) in enumerate(halves):
        h_words_spans = [(cx, w) for cx, w in spans if h_lo <= cx < h_hi]
        h_gaps = [(a, b) for a, b in _density_gaps(h_words_spans, h_lo, h_hi)
                  if b - a >= min_gap]
        half_w = h_hi - h_lo
        split = None
        for a, b in h_gaps:
            mid = (a + b) / 2
            if h_lo + 0.1 * half_w <= mid <= h_lo + 0.6 * half_w:
                split = (a + b) / 2
                break
        if split is not None:
            bands.append((h_lo, split))
            bands.append((split, h_hi))
            labels.append("2sub")
        else:
            bands.append((h_lo, h_hi))
            labels.append("1sub")
        if half_i == 0:
            n_left = len(bands)
    return bands, "2up(" + ",".join(labels) + ")", n_left


def assign_band(cx, bands):
    for i, (x0, x1) in enumerate(bands):
        if x0 <= cx < x1:
            return i
    # fell in a gutter/gap: snap to nearest band
    dists = [min(abs(cx - x0), abs(cx - x1)) for x0, x1 in bands]
    return dists.index(min(dists))


def band_texts_for(words, bands):
    """One text block per band (empty string if a band got no words),
    index-aligned with `bands` so callers can split left/right halves."""
    by_band = {i: [] for i in range(len(bands))}
    for w in words:
        cx = w["left"] + w["width"] / 2
        by_band[assign_band(cx, bands)].append(w)

    band_texts = []
    for i in range(len(bands)):
        bw = by_band[i]
        if not bw:
            band_texts.append("")
            continue
        lines = {}
        for w in bw:
            key = (w["block"], w["par"], w["line"])
            lines.setdefault(key, []).append(w)
        ordered = sorted(lines.values(), key=lambda ws: sum(w["top"] for w in ws) / len(ws))
        out_lines = []
        for ws in ordered:
            ws.sort(key=lambda w: w["left"])
            out_lines.append(" ".join(w["text"] for w in ws))
        band_texts.append("\n".join(out_lines))
    return band_texts


def cmd_assemble(args):
    base, images_dir, tsv_dir = work_dirs(args.pdf)
    total = page_count(args.pdf)
    pages = parse_pages(args.pages, total)
    log_path = base / "layout_log.csv"
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    log_rows = []
    chunks = []
    done = 0
    for n in pages:
        tsv = tsv_dir / f"page_{n:03d}.tsv"
        if not tsv.exists():
            print(f"skip p.{n}: no tsv, run ocr first", file=sys.stderr)
            continue
        page_w, page_h, words = parse_tsv(tsv)
        bands, layout, n_left = detect_bands(words, page_w or 1)
        log_rows.append((n, layout, ";".join(f"{a:.0f}-{b:.0f}" for a, b in bands)))
        texts = band_texts_for(words, bands)

        if args.two_up and n_left is not None:
            left_page = args.page_offset + 2 * (n - 1)
            right_page = left_page + 1
            left_text = "\n".join(t for t in texts[:n_left] if t)
            right_text = "\n".join(t for t in texts[n_left:] if t)
            if left_text.strip():
                chunks.append(PAGE_MARKER.format(n=left_page) + "\n" + left_text)
            if right_text.strip():
                chunks.append(PAGE_MARKER.format(n=right_page) + "\n" + right_text)
        else:
            marker_n = args.page_offset + 2 * (n - 1) if args.two_up else n
            text = "\n".join(t for t in texts if t)
            chunks.append(PAGE_MARKER.format(n=marker_n) + "\n" + text)
        done += 1

    with open(out_path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(chunks) + "\n")
    with open(log_path, "w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["page", "layout", "bands"])
        w.writerows(log_rows)

    print(f"assembled {done}/{len(pages)} page(s) -> {out_path}")
    print(f"layout log -> {log_path}")
    return 0


# ------------------------------------------------------------------------ verify

def _read_text(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def cmd_verify(args):
    old_text = _read_text(args.old)
    new_text = _read_text(args.new)

    old_markers = len(PAGE_MARKER_RE.findall(old_text))
    new_markers = len(PAGE_MARKER_RE.findall(new_text))
    old_lines = old_text.count("\n")
    new_lines = new_text.count("\n")
    print(f"page markers: old={old_markers} new={new_markers}")
    print(f"lines:        old={old_lines} new={new_lines}")

    for term in filter(None, [args.term, args.decoy]):
        pat = re.compile(r"\b" + re.escape(term) + r"\b", re.IGNORECASE)
        oc, nc = len(pat.findall(old_text)), len(pat.findall(new_text))
        print(f"'{term}' hits: old={oc} new={nc}")

    cite_re = re.compile(re.escape(args.term) + r"\s*[,:]?\s*(\d+)", re.IGNORECASE)

    def citations(text):
        return {f"{args.term} {m.group(1)}" for m in cite_re.finditer(text)}

    old_c, new_c = citations(old_text), citations(new_text)
    only_new = sorted(new_c - old_c)
    only_old = sorted(old_c - new_c)
    print(f"citations: old={len(old_c)} new={len(new_c)} "
          f"only_in_new={len(only_new)} only_in_old={len(only_old)}")
    if only_new:
        print("  sample only-in-new:", ", ".join(only_new[:20]))
    if only_old:
        print("  sample only-in-old:", ", ".join(only_old[:20]))
    return 0


# ---------------------------------------------------------------------------- all

def cmd_all(args):
    rc = cmd_extract_images(args)
    rc = cmd_ocr(args) or rc
    rc = cmd_assemble(args) or rc
    return rc


def main():
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def add_common(p):
        p.add_argument("--pdf", required=True)
        p.add_argument("--pages", help="e.g. 1,3,70-75 (default: all)")

    e = sub.add_parser("extract-images", help="render PDF pages to PNG")
    add_common(e)
    e.add_argument("--dpi", type=int, default=400)
    e.add_argument("--force", action="store_true")
    e.set_defaults(func=cmd_extract_images)

    o = sub.add_parser("ocr", help="OCR page PNGs to word-box TSV")
    add_common(o)
    o.add_argument("--force", action="store_true")
    o.set_defaults(func=cmd_ocr)

    a = sub.add_parser("assemble", help="TSV -> plain text with page markers")
    add_common(a)
    a.add_argument("--out", required=True)
    a.add_argument("--two-up", action="store_true",
                   help="leaf holds 2 printed pages side by side; emit one marker per printed page")
    a.add_argument("--page-offset", type=int, default=0,
                   help="printed_left_page = page-offset + 2*(leaf_index-1), 1-based leaf_index")
    a.set_defaults(func=cmd_assemble)

    al = sub.add_parser("all", help="extract-images + ocr + assemble")
    add_common(al)
    al.add_argument("--dpi", type=int, default=400)
    al.add_argument("--force", action="store_true")
    al.add_argument("--out", required=True)
    al.add_argument("--two-up", action="store_true")
    al.add_argument("--page-offset", type=int, default=0)
    al.set_defaults(func=cmd_all)

    v = sub.add_parser("verify", help="compare old vs new corpus text")
    v.add_argument("--old", required=True)
    v.add_argument("--new", required=True)
    v.add_argument("--term", default="Popisi")
    v.add_argument("--decoy", default="Porisi",
                   help="a known misread to check is gone (set '' to skip)")
    v.set_defaults(func=cmd_verify)

    args = ap.parse_args()
    sys.exit(args.func(args))


if __name__ == "__main__":
    main()
