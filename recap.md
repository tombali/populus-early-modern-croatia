# Recap: work diary and change log

Newest day first. Add an entry at the end of every working session (or
before switching laptops), then commit and push it with the work.
Each entry has three parts: what was done, the state at the end of the
day, and what is open next.

---

## 2026-12-15 (Tue), thirty-seventh session: how-to page

### Done
- New `web/howto.html` + `web/css/howto.css` (hand-edited): the data in brief,
  Maps (tabs, colours, drawer, legends, deep links `map.html#tab`), Charts,
  Browse, and ten worked examples. Counts checked in Browse in headless Chrome:
  Zabok 117, Kaptol 1553 = 13, Varaždin 1517 with 5+ selišta = 115, Bradach 129.
- "How to" button added to the headers of `template.html`, `charts_template.html`,
  `explorer_template.html` (map/charts/explorer rebuilt) and a card on `index.html`.
- `web/README.md` updated.
- Home page footer: support line with a link to ister.substack.com.

### State at end of day
- Data and pins unchanged.

### Open / next
- Examples 1-2 and 4 (map tabs) are written from the code, not clicked through.
- Re-check the quoted counts after any data change.

---

## 2026-12-10 (Thu), thirty-sixth session: glyph clicks

### Done
- Bug: clicking the flame (or any cause/holder glyph) on a marker did not open
  the drawer, but the circle behind it did. Glyphs are `<path>`s, and the map's
  mouse handler treated any path as background and started a drag, so the click
  went to the map. `web/js/map.js` (`?v=97`) now ignores presses inside a
  `.marker`. Touch was not affected. Not confirmed with a real mouse click.

### State at end of day
- Data and pins unchanged.

### Open / next
- Check the flame click in a browser.

---

## 2026-12-09 (Wed), thirty-fifth session: bibliography gaps, source disagreements

### Done
- Rule from the user: every work named in a note must be in `bibliography.csv`.
  Added 15 entries (Klaić x3, Krčelić, Istvánffy, Horvat x2, Varaždinski
  zbornik, Statuta Capituli Zagrebiensis, Bösendorfer, Dobronić, Pajur,
  Barčan thesis, Diplomatarium Crisiensium, Acta comitialia). Dobronić, Pajur
  and Acta appear only in superseded cache rows, so no popup shows them yet.
  Pajur's journal and Krčelić's edition are not recorded in the repo.
- Disagreement screen, own data only: the book's modern name (`places.modern_place`)
  against our pin. 190 pinned places differ; 49 non-area ones have a popup
  that does not say so: `docs/book_vs_pin.md`.
- The older Heller-OCR conflict screen over all places gave 168 hits, almost all
  OCR entry-splitting noise; not used.
- Committed and pushed as 24b9617 (with the web work below: c3faa41).

### Done (later)
- Popup now adds "The tax-list book reads this as X" where it differs from the
  pin and the note does not already say so (`web/evidence.py`, 79 places).
  Barčan = Sven Barčan (Pula 2025, in the corpus).

### Done (later still)
- Click popup is now a drawer: right-hand panel on desktop, bottom
  sheet (55% height) on phones. Panning/zooming no longer closes it; x, Esc
  or a year/view change does. The map pans so the clicked marker is not under
  it. `web/js/map.js` (`?v=85`), `web/css/map.css` (`?v=41`), `template.html`,
  `map.html` rebuilt. Desktop: the drawer sits inside the map box (same height as the map) with
  "Why here" open by default; phones keep the closed bottom sheet. Not tested in a
  browser yet (`?v=86`, css `?v=42`); not committed.

### Done (four new map tabs)
- `web/build_web.py` adds `hearths` (1553 dica vs dimnica per place: 240 places,
  81 in both, 142 dica only, 17 dimnica only), `dep` (selišta held by
  relicta/heredes/orphani per place-year), `turnover` (holders also present in
  the county's previous list) and `countyYears` to the map data.
- `web/js/map.js` (`?v=87`): tabs "1553 hearths", "Widows & orphans",
  "Turnover" (new / same / mixed / new holders, dropped from next list).
  The Recovery tab was built and then removed at the user's request.
  Checked in headless Chrome (markers drawn, no script errors, 1553 hearths
  screenshot); the other two only by marker counts. Not committed.
- Layout: the ten map tabs share one row with the play/Home/Charts/Browse
  buttons (`.navrow`, `map.css?v=45`); the tab strip scrolls sideways when
  narrow, and phones stack tabs above the buttons. "Show certainty" off now
  gives dot markers an edge in their own colour (`dot()`, `?v=89`).
- Menus: tabs now look like the header buttons (`common.css?v=8`). Maps and Charts
  share one layout (Browse has no tabs, so its links stay top right): title, then a `.navrow` (tabs left, page links
  right), then the one-line description. Index page untouched.
- Narrow widths (`common.css?v=10`): no scrolling tab strip. `.navrow` wraps, the
  tabs wrap onto extra rows so every tab is visible, and the page links drop
  below them. Checked at 500/800/1100/1400 px.
- "Show certainty" is on by default only on the first map (Taxable selišta);
  every other tab starts with it off (`setView`, `?v=91`).
- Legends are clickable (`map.js?v=93`, `map.css?v=47`): click an entry to hide or
  show those markers (change, abandoned causes, coverage, 1553 hearths, turnover),
  and the location-tier entries on any map with certainty on; "Show all" resets.
  Resets on tab change. Holders keeps its own checkboxes. Checked by scripted
  clicks in headless Chrome (marker counts drop and return).
- Charts page has a new "Turnover" tab (`charts.js?v=12`): holder continuity,
  places new to a list, places missing from a list (per county), and a stacked
  chart of how many places kept their holders (a continuity-by-gap chart was
  built and removed at the user's request). Data:
  `turnStats` (per list and county, in `build_web.py`, also in the charts page
  data). Lists with under 20 places, or whose previous list has under 20, are
  left out. Checked by screenshot in headless Chrome. Not committed.
- Two more charts (`charts.js?v=15`; a place x list persistence heat map was
  built and removed as too cluttered): a log-log scatter of taxable
  against abandoned selišta (Abandonment causes tab; 464 place-lists that record
  both), and a log-log scatter of 1553 dica against dimnica (new tab "1553 dica &
  dimnica"; 81 places). `hearths` added to the charts page data. Checked by
  screenshot in headless Chrome. Not committed.
- Five more charts (`charts.js?v=16`; `build_web.py` adds `rates`, `conc`,
  `lorenz` to the charts data): County trends tab gets median place size per
  county, the spread of place size (quartile band, median, 90th percentile),
  the tax rate per selište (forint x 100 + denar, only 13 of 23 lists state it;
  1596 = 455 d) and rate x taxable selišta; Holders tab gets the share held by the
  top tenth of holders per county and Lorenz curves (1517/1553/1576/1596). Holders
  are matched by name, many by surname only, so concentration is overstated.
  Checked by screenshot in headless Chrome. Not committed.
- Browse page: the example text in the Place, Person and Institution boxes is now
  the most frequent real value in the data (`explorer.js`), not a made-up one.
  Not committed.
- Caveats: holders are matched by normalised name; family status is recorded
  in only some lists; dimnica counts hearths, not selišta.

### Open / next
- 627 `Iwanych-oppidum`: pin Lupoglav is a dependent village of the Ivanić
  estate; the book and place 622 say Ivanić-Grad. Ask the user before moving.
- The other six checked (150, 58, 1095, 951, 1390, 1474): pins stand; see
  `docs/book_vs_pin.md`. Heller Varasdiensis/Veroecensis not read.
- 29 `place_evidence.csv` rows are skipped because their pin's note changed.

---

## 2026-12-09 (Wed), thirty-fourth session: missing labels when zoomed in

### Done
- Bug: with "Place labels" on, some dots had no label (78 of 618 in 1507).
  They were yellow pins within 150 m of a green pin; the spot has one shared
  label on the green dot, and when zoomed in the yellow dot is fanned out far
  from it.
- `web/js/map.js` (`?v=84`, also in `map.html` and `template.html`): a marker
  drawn more than 16 screen px from its spot's first marker gets its own
  label. Zoomed out the shared label is unchanged. Checked in Chrome at 1507:
  0 unlabeled when zoomed in.
- Committed and pushed as 26b2116.
- "Why here" citations shortened: book entries in `data/manual/bibliography.csv`
  lose series, place and year (Heller x4, Engel, Pálosfalvi, Salopek, Adamček
  1980, Jaklinović, Pavleš Podravina, Begović Bego). Journal articles keep
  volume and pages. `build_web` and `build_explorer` rerun. Not committed.

### State at end of day
- Data and pins unchanged: 1,799 places, green 910 / yellow 855 / red 34.

### Open / next
- Commit the shorter citations when the user says so.
- Otherwise as in the thirty-first session below.

---

## 2026-12-08 (Tue), thirty-third session: phone layout

### Done
- The site now works on phones; desktop looks as before. Phone rules sit in a
  media query (max-width 700px, or a touch screen under 500px high) at the end
  of each file in `web/css/`.
- Map: controls below the map, only the selected year under the slider, pinch
  zoom, drag from a marker, tap for the popup (`js/map.js?v=83`).
- Charts scroll sideways at a readable size and no longer block page scrolling
  (`js/charts.js?v=10`). Browse filters stack; home header text is veiled.
- Checked in Chrome phone emulation only, not on a real phone.
- Committed together with the earlier `README.md` edit (place counts, 150 m
  spots), and pushed as 503263b.

### State at end of day
- Data and map pins unchanged: 1,799 places, green 910 / yellow 855 / red 34.

### Open / next
- Try it on a real phone.
- Otherwise as in the thirty-first session below.

---

## 2026-12-08 (thirty-second session: overlapping pins and labels)

### Done
- `web/js/map.js`: pins within 150 m now count as one spot (before: only exact
  coordinates). One label per spot names every place there; different
  certainty dots are set apart. No pin moved. `map.js?v=82`.
- Found by the user at Raščani (`Hraschan` / `Gwnnyak`, 5 m apart).
- Committed and pushed as 78345fd.

### State at end of day
- Map unchanged: 1,799 places, green 910 / yellow 855 / red 34.

### Open / next
- As in the thirty-first session below.

---

## 2026-12-08 (Tue), thirty-first session: neighbour-distance screen

### Done
- Screened 993 green authorities for pins far (over ~10 km) from the places
  listed around them: 70 flagged. Read a summary of each; checked page images
  and other books only for the doubtful ones.
- Green, moved: `Lwka, Rechycza` to Luka Pokupska; `Nowygrad aliter
  Zdenchecz` to Novigrad (Prerovec); `Peschenicza` to Pešćenica by Lekenik;
  `Ozwgyo, Zenthgergh` to Osuđevo (Pavleš); `Kapella` (1414) to Kapela
  Ravenska; `Megereche cum provincia` to Međurić; `Koztanyewcz, Lekenyk ...`
  to Kostanjevec by Donja Lomnica; `Welyke, Dwlepzka` to Donja Velika.
- Yellow, moved: `Pristawcz` (Raven), `Ramacha Welge` (Bršljanica),
  `Zenaharazthya` (Dijakovac), `Sancte Anna` (Donja Vrijeska), `Zdenchecz`
  3466 (Cirkvena-Žabno), `Thomasdowcz` 3058 (Novigrad Podravski; 3061 stays
  at Tomašica), `Zela` 3477 (Rovišće), `Borowe` (Zdenci).
- Checked the 18 other green pins from the old "Heller sweep" pass: 17 hold
  up; `Zwhodol` (3830) moved from Žunci (a misread line) to a yellow area by
  Gojlo.
- Committed and pushed as 7aa296b.

### State at end of day
- Map places 1,799: green 910 / yellow 855 / red 34. 1,773 of 1,812
  authorities located; validation passes, no place ID changed.

### Open / next
- **Šimunovec, to be done later (user, 2026-12-08); do not move without a yes:** Heller, Engel and the list
  neighbours put most `Symonowcz` entries east of Žitomir; only 1598
  `Symuncheucz` fits the pin near Sesvete. Not moved.
- Photos of Pavleš pp. 229-231 and 187; the user's Dijakovac pin.

---

## 2026-12-08 (Tue), thirtieth session: Babynschyna

### Done
- `Babynschyna` (88-90, 263) from green at Babinac Ivanski to a yellow area by
  Korenovo: the same holders had it and Koren (Horwathych 1495, Othawlych
  1513-1520). Heller's identification rests on the similar name; Engel does
  not identify our entry.
- Read: book neighbours and holders, Heller's text entry, Engel, the corpus,
  one web search (nothing). Pavleš p. 199 puts a Babinščina in the Javorovec
  vesnikat of the Đurđevac estate; whether that is ours is open.
- Committed and pushed as d045857.

### State at end of day
- Map places 1,808: green 923 / yellow 851 / red 34. 1,782 of 1,821
  authorities located; validation passes, no place ID changed.

### Open / next
- Photos of Pavleš, *Podravina*, pp. 229-230 (Babinščina, Otavlić, Horvatić,
  Malikovec) and p. 187; the user's Dijakovac pin.

---

## 2026-12-08 (Tue), twenty-ninth session: Pavleš pass

### Done
- 208 green pins rested on Heller alone; Pavleš's texts mention the name for
  72 (44 Križevci, 28 Varaždin and Zagreb). Read the passages for all 72.
- `Banowcz` (104-106) to a yellow area north-west of Koprivnica (Podravina
  p. 108).
- `Also Chezmycze` (22-26) split off Čazma town: yellow, around Veliko
  Trojstvo (Pavleš; Heller says Botinac/Martinac with "?").
- `Chasmafew` (495, 499) split off Čazma: yellow, west of Topolovica (Engel
  4KÖ131, same holder).
- `Mosynya, Meglecz` (2070) from Orovac to Šandrovac; `Palychna Zenthpeter,
  Gradysthe` (2381) from Palešnik to Severin.
- `Chebenowcz` (500) turned yellow (Pavleš: between Markovac and Čvrstec).
- Varaždin and Zagreb: no changes (Pavleš's hits are homonyms).
- Checked Ivić, *Prilozi* (Starine JAZU 35, 1916), from vojnakrajina.ffzg.unizg.hr:
  OCR in `sources/corpus/ivic_prilozi_starine35.txt` (git-ignored, this laptop
  only). 31 red/yellow names have a look-alike; those read are other places.
  No pins changed.
- Committed and pushed as 164ea94.

### State at end of day
- Map places 1,809: green 925 / yellow 850 / red 34. 1,783 of 1,822 authorities
  located; 4,227 raw places; validation passes, no place ID changed.

### Open / next
- `Babynschyna` (88-90) at Babinac Ivanski: Heller says so, but its list
  neighbours are around Korenovo, about 12 km north. Not settled.
- `Greda` (1056): Pavleš has more than one village of the name; left as is.
- Names Pavleš mentions only in indexes or footnotes were not followed up, and
  the other 136 Heller-only pins have no Pavleš mention by spelling.
- Photos of Pavleš pp. 187 and 229; the user's Dijakovac pin.

---

## 2026-12-08 (Tue), twenty-eighth session: popups shared between places

### Done
- Popup text comes from the coordinate cache (keyed by county + modern name),
  so groups sharing a modern name showed each other's explanations. Read all
  131 shared popups and checked the green groups whose names differ.
- Moved, green: `Lepsincz` to Lepšić; `Cheresnyo` (518, 519, 4132) to
  Črešnjevo; `Bwsowcz` 1507 to Bušetina; `Zlobochyna, Zwybowcz` and `Zwybowcz`
  from Zetkan to Malo Korenovo; `Komor, Wladyzlowcz` to Komor.
- Moved, yellow: `Garyghnycza` to Berek; `Thallocz` to Velika Peratovica;
  `Jarna` to the upper Sirova Katalena and `Gregoryancz` to Miholjanec (both
  Pavleš); `Bobowycza, Kapolna` to the Kapela-Dubovica area; `Drakcha` with
  `Drascha`.
- Turned yellow, not moved: `Gywrgekowcz`, `Lachalowcz`, `Drawamelleke`,
  `Fabyanchewcz`, `Dobownyk`.
- Popup text only: `Barowcz`, `Belwdowyna`, `Kalecz`, `Konzka`, `Zent Jacab`,
  `Kopino, Sabnicha`. New bibliography key `dugacki_regan`.
- On the user's yes: Kapela and Dubovica of 1573-1596 (782, 1416-1418, 272,
  273) are one green pin by Veliki Bukovec (Pavleš, Podravina 21, 2012; new
  key `pavles_bednja`).
- Gotcha: geocode cache rows are per county; a Varaždin or Virovitica entry
  needs its own row.
- Committed and pushed as `f270bbd`.

### State at end of day
- Map places 1,811: green 928 / yellow 849 / red 34. 4,227 raw places,
  1,785 of 1,824 authorities located; validation passes, no place ID changed.

### Open / next
- The other shared popups were read and left as spelling variants; they were
  not each checked against the sources. `Cheresnyo, Wydowcz` and
  `Zenth Wyd, Chresnevo` stay at Vidovec (user's coordinates).
- Pavleš pass over pins that rest on Heller alone.

---

## 2026-12-08 (Tue), twenty-seventh session: small fixes

### Done
- `Zakowcza` (3419, 1507) moved from Zvekovac to Čađavica (book index; same
  slot and holder as `Zagyowcza` of 1513; Engel 1KÖ90).
- `Zerkowcz` (3662, 1507) moved from Zvekovac to the `Zerchewcz` area by
  Općevac (Heller p. 271, book index), yellow.
- `Hrwssowcz, Bwsthyncz` (1208, 4004) moved from Ruševac to Buščinec by Bolč,
  yellow: Pavleš (Cris 11, 2009) cites these 1517 and 1520 pages as Buščinec.
- Turned yellow, position unchanged (both are user-provided coordinates):
  Miletinec (2029, 2109, 2110, 2112, 4056) and `Lazthesyn` at Severin
  (1731-1733, 1742).
- Popups corrected: `Zekowcz` and `Zwynarcz` are exact identifications in
  Heller and Engel. `Hromchowcz` got its own area name by Svinjarec.
- Committed and pushed as `f270bbd`.

### State at end of day
- Map places 1,821: green 945 / yellow 842 / red 34. 4,227 raw places,
  1,795 of 1,834 authorities located; validation passes, no place ID changed.

### Open / next
- Pavleš pass over pins that rest on Heller alone.
- Photos of Pavleš, *Podravina*, pp. 187 and 229 (`Buchyncz`, `Malikowcz`).
- The user's Dijakovac pin.

---

## 2026-12-08 (Tue), twenty-sixth session: the green "area" pins

### Done
- Reviewed the 45 green pins whose popup called them approximate or area-only,
  and applied on the user's yes.
- Moved, still green: `Farkasowcz` (856) to Farkaševac; `Conthowcz` (600) to
  Kontovac by Rašenica; `Hatko` / `Hothko` (1125, 1127, 1158) to Mali Grđevac;
  `Powsahegh` (2558, 2559, 2562) to Srijem; `Bwschyncz` (406) to Bušić.
- Moved, now yellow: `Bwdnak` (388) to Gunjak; `Mochylo` (2046) to the
  Podravske Sesvete area; `Zygeth` (3845) to the Sopje area.
- Turned yellow: Gunjak, `Mogovina` (joined 2050), `Gorbonokfew`, `Mochrycha`
  (2043), `Zemche` (3505), `Bwchyncz` (386).
- Popup reasons written or corrected for Grubišno Polje, Husarec, Fejérkő.
- The user's three hand pins checked and confirmed, not moved: Bedna (Engel
  1KÖ125), Kopačevac (Engel 9KÖ170), Jugovac (Engel 1KÖ100; Pavleš p. 192).
  Reasons added.
- User: **trust Pavleš over Heller**. The 1507-1543 `Bwsthyncz` / `Bwschyncz`
  (406, 411, 412) moved from Bušić to a yellow area by Bolč (Pavleš, Cris 16,
  2014; new bibliography key `pavles_gomila`). The 1495 `Bwchyncz` (386) moved
  to Heller's Jakopovac / Stare Plavnice area. The 1520 `Kopochowcz` (1535)
  joined the `Kopozowcz` group by Čazma, now yellow, pin just south-east.
- Pavleš, *Podravina*, p. 187 (a `Buchyncz` noble) is not among the photos.
- Heller pages not read: Kučan (Varaždin volume, letter K not photographed),
  Marijanci and Martinpotok (Virovitica volume not in the corpus).

### State at end of day
- Map places 1,822: green 948 / yellow 840 / red 34. 4,227 raw places; 1,796 of
  1,835 authorities located. Validation passes; no place ID changed.
  Committed and pushed as `b01099e`.

### Open / next
- The 45 were picked by their popup wording; other green pins may also rest on
  an area-only source (`Kopozowcz` was one).
- `Hrwssowcz, Bwsthyncz` (1208, 4004) stays at Ruševac; not examined against
  Pavleš.
- **Check `Malikowcz` later**; the user's Dijakovac pin; Viča Sela and Sela.

## 2026-12-08 (Tue), twenty-fifth session: the ready-to-check items

### Done
- `Vokssyncz` (3151): moved to the user's spot, "Vukšinec kraj Donje Stubice"
  (45.99284, 15.96867), now green (Engel 26ZB7, Stubica holdings).
- Heller page images read for the yellow name-match pins. Two notes were wrong
  and are fixed: `Swystowcz` (2958) is "Gegend Klokočevac", not Rovišće (pin
  moved there); `Kernyn` / `Krenyn` (1450, 1451, 1636, 1637) has no "towards
  Kladare", an OCR column mix-up. `Zenth Andras` was checked on the OCR text
  only; the rest match their pages.
- `Dyakowcz` by Duhovi (821): pin unchanged; the note now says that Heller
  cites this entry under Djakovac (Dijakovac), about 30 km off.
- Šipak: Heller (Zagreb, p. 113) does identify our entry. Prigorje (2625) and
  Klenovec (1459): still no gazetteer identification; notes rewritten (Klenovec
  from Pavleš, Cris 13/1, p. 173).
- On the user's yes, Prigorje (2625, 2626) and Klenovec (1459, 1460) turned
  yellow, with area pins on the same spots.

### State at end of day
- Map places 1,828: green 963 / yellow 831 / red 34. 4,227 raw places; 1,802 of
  1,841 authorities located. Validation passes; no place ID changed.
  Committed and pushed as `3c4fb92`.

### Open / next
- **Check `Malikowcz` later** (user): place IDs 1916 and 4055; start with
  Pavleš, *Podravina u srednjem vijeku*, p. 229.
- The user's Dijakovac pin is about 25 km east of its list neighbours; move
  only if they say so.
- Viča Sela and Sela rest on the book only; not re-examined.

## 2026-12-08 (Tue), twenty-fourth session: the three doubtful pins

### Done
- `Dyakowch` (820): moved from Dijankovec to a yellow area by Miletinec, with
  the 1517 `Dyakowcz` of the same Nicholas (row 100732, split, new place ID
  4227). Popisi pp. 96 and 129; Peklić's reading does not fit the position.
- `Vokssyncz` (3151): moved from Vukšin Šipak to a yellow area north of Donja
  Stubica (Engel 26ZB7 Vukšinec; Popisi 1588 p. 340 and 1596 p. 362).
- `Malikowcz`: unchanged, still "doubt"; note rewritten. Katušić's 1538
  regest names the family but no location.

### State at end of day
- Map places 1,828: green 964 / yellow 830 / red 34. 4,227 raw places; 1,802 of
  1,841 authorities located. Validation passes; no existing place ID changed.
  Committed and pushed as `aff049e`.

### Open / next
- **Check `Malikowcz` later** (user): place IDs 1916 and 4055, "doubt" by
  Korenovo. Same holder, Andrew Horwath, with villages around Korenovo in 1517
  (Popisi p. 96) and towards Novigrad Podravski in 1520 (p. 129). Start with
  Pavleš, *Podravina u srednjem vijeku*, p. 229, which indexes `Malykowch`;
  that page was not found among the photos.
- Vukšinec could be green once its spot is known (no mapped point found).
- `Dyakowcz` by Duhovi (3755) not re-examined.
- Heller page images for the yellow, area-only pins of the name-match pass.

## 2026-12-08 (Tue), twenty-third session: the open items

### Done
- Source row 10248: 1675 corrected to 1576 (Popisi p. 288) through
  `value_corrections.csv`; the empty 1675 campaign is gone.
- `tools/resolve.py` now appends LF line endings.
- Heller page images read for the green pins of the last pass that rest on
  Heller: all as cited. The Markuševačka Trnava note was reworded (Heller cites
  1507 and 1517, not our 1573 form). Images for that pass's yellow, area-only
  pins were not read.
- The 13 "hand" and "doubt" notes checked:
  - Small `Brezoycza` entries moved off the pin near Đurđevac: parish priest to
    Kalnik; the 1495 (More), 1513 and two 1520 holdings to the Čvrstec
    Brestovica (split, new place ID 4226); one 1520 holding to a yellow area by
    Globočec.
  - `Mosyna` joined to Šandrovac (green); `Korbawa` joined to Grđevac (green,
    Heller cites it there).
  - Breznica and Diankovec turned yellow (no source fixes them).
  - Međurić, Lukavec, Dijakovac, Dugi vrh, Samoborski Otok: reasons recorded,
    pins and colours unchanged.

- Then (user: "yes, yes"): Dijakovac and Dugi vrh turned yellow, on the same
  spots; the 1495 `Drasowcz` (770) joined the Drasewcz area by Korenovo.
- Popup notes of the changed pins state the reasons (user).

### State at end of day
- Map places 1,828: green 964 / yellow 830 / red 34. 4,226 raw places; 1,802 of
  1,841 authorities located; 12,664 of 12,799 entries. Validation passes; no
  existing place ID changed. Committed and pushed as `7f9e643`.

### Open / next
- Still "doubt": Diankovec, Malikowcz, Vukšin Šipak.
- Heller page images for the yellow, area-only pins of the name-match pass.

## 2026-12-07 (Mon), twenty-second session: "Matched on the modern name"

### Done
- Full pass over the 233 places with that note (user): 68 confirmed,
  13 moved, 15 joined, 135 area only (yellow),
  2 left. 59 went green to yellow, 25 yellow to green. Table
  and limits in `docs/name_match_recheck.md`.
- Three names split (`place_splits.csv`): new place IDs 4223-4225.
- Added Krmpotić to `data/manual/bibliography.csv`.
- Prasnycza moved from Zdenčac to a yellow area by Trema (user), with
  Praznycha; Pavleš against Heller.
- Committed and pushed as `937a592`.

### State at end of day
- Map places 1,831: green 968 / yellow 829 / red 34 (fewer places because
  variants of one name now share a pin). 4,225 raw places; 1,805 of 1,844
  authorities located. Validation passes; no existing place ID changed.

### Open / next
- Heller page images not checked for this pass.
- 8 "hand" and 5 "doubt" notes; source row 10248 dated 1675 (probably 1576);
  line endings in `tools/resolve.py`.

## 2026-12-07 (Mon), twenty-first session: "transcribed dataset" pins

### Done
- Checked the 174 places whose popup said "Modern name as given in the
  transcribed dataset" and moved the wrong ones (table in
  `docs/name_match_recheck.md`). New place IDs 4220-4222.
- Second pass (user: "fully check"): read all 145 remaining sheets one by one;
  moved Pregrada, Kraljevec Sesvetski, Vrbovec, Ratkovec and five more.
- Karpowcz moved to a yellow area by Zajezda (user). Wrote evidence for the 134
  checked pins into `data/manual/place_evidence.csv`.
- New rule in `CLAUDE.md` (user): every name check uses Engel, Heller, the
  tax-list book with its place index, and the rest of the corpus / web.
- Committed and pushed as `dc33d47`.

### State at end of day
- Map places 1,883: green 1015 / yellow 834 / red 34. 4,222 raw places; 1,857 of
  1,896 authorities located; no place left on the dataset basis. Validation
  passes; no existing place ID changed.

### Open / next
- No gazetteer identification: Prigorje, Šipak, Klenovec (Viča Sela and Sela
  rest on the book only).
- Raw data: source row 10248 (Gregorowcz) is dated 1675, probably 1576.
- Consider fixing the line endings in `tools/resolve.py`.

## 2026-12-07 (Mon), twentieth session: rest of the namesake screen

### Done
- Went through the remaining flagged groups; applied the second batch in
  `docs/name_match_recheck.md`. New place IDs 4209-4215. All committed in `6c6e82a`.
- Then moved Dolyane to Dolanski Jarak (user decision), applied Brestowcz and
  Fychowcz, and settled Jalševec/Ladislavec, Slanje and Bušin.
- Moved Crysancz/Krysancz to an area by Špičkovina, then read the last flagged
  groups: Zerdahel, Racha, Gregorchyncz, Gwrgewcz, Gregorowcz, Zenth Marthon.
  New place IDs up to 4219.

### State at end of day
- Map places 1,894: green 1033 / yellow 827 / red 34. 4,219 raw places; 1,868 of
  1,907 authorities located. Validation passes; no existing place ID changed.

### Open / next
- Raw data: source row 10248 (Gregorowcz) is dated 1675, probably 1576. Check
  the book before changing it.
- Consider fixing the line endings in `tools/resolve.py`.

## 2026-12-07 (Mon), nineteenth session: namesake villages

### Done
- Stricter screen: 47 green groups flagged; moved the clear namesake cases
  (table in `docs/name_match_recheck.md`). New place IDs 4203-4208.
- Pitfall: a comma in a new modern name overwrites the cache entry of the part
  before it. Caught by comparing pins with HEAD, and fixed. Commit `48ba8e4`.

### State at end of day
- Map places 1,881: green 1040 / yellow 807 / red 34. 4,208 raw places; 1,855 of
  1,894 authorities located. Validation passes; no existing place ID changed.

### Open / next
- 35 flagged groups not yet read.
- Decide on Crysancz, Brestowcz, Fychowcz, Leschan.
- Consider fixing the line endings in `tools/resolve.py`.

## 2026-12-07 (Mon), eighteenth session: Prezeka and Hrwsowcz

### Done
- Prezeka checked, no change. Hrwsowcz split between Rusevac, Ruskovac and the
  Krestelovac area (`docs/name_match_recheck.md`). New place IDs 4200-4202.
- Pitfall: a split must leave each old place at least one main-sheet row
  (source_row below 100000), or all later place IDs shift. Caught by the ID
  comparison and redone. Commit `827da51`.

### State at end of day
- Map places 1,871: green 1034 / yellow 803 / red 34. 4,202 raw places; 1,845 of
  1,884 authorities located. Validation passes; no existing place ID changed.

### Open / next
- The rest of the groups flagged by the year-by-year screen.
- Decide on Crysancz, Brestowcz, Fychowcz, Leschan.
- Consider fixing the line endings in `tools/resolve.py`.

## 2026-12-07 (Mon), seventeenth session: six more merged names

### Done
- Split Megwrechye, Hraschyna, Petrowyna, Podgorya and Orehowcz, moved the
  Vyllo entries to Viljevo, and fixed the three "near Velike Sesvete" pins.
  Table in `docs/name_match_recheck.md`.
- New place IDs 4193-4199. Commit `6452567`.

### State at end of day
- Map places 1,870: green 1033 / yellow 803 / red 34. 4,199 raw places; 1,844 of
  1,883 authorities located. Validation passes; no existing place ID changed.

### Open / next
- Merged names still to check: Prezeka, Hrwsowcz, then the rest of the 78
  groups flagged by the year-by-year screen.
- Decide on Crysancz, Brestowcz, Fychowcz, Leschan.
- Consider fixing the line endings in `tools/resolve.py`.

## 2026-12-07 (Mon), sixteenth session: check against the Heller page images

### Done
- Read the Heller scans (`Desktop/populus knjige/`) for today's pins. The OCR
  had misled in places; use the page images, not the OCR, to attribute an entry.
- Corrected: Czerye to Cerje Pokupsko, Dobrawa 1570-1579 to Dubrava
  Farkasicka, the Berislavic Mlaka entries to Mala Mlaka, Belowarcz off
  Bjelovar (yellow, near Gostovic). Two popup texts reworded.
- Split the Markowcz group (33 entries) into the Dubravski, Trojstveni and
  Krizevacki villages plus approximate pins; table in
  `docs/name_match_recheck.md`.
- Split three saint names that each covered several villages: Zenth Gergh,
  Zenth Iwan and Myndzenth (table in `docs/name_match_recheck.md`).
- New place IDs 4175-4192 in all.
- Today's work (fourteenth to sixteenth sessions) is in commit `29c4119`.

### State at end of day
- Map places 1,863: green 1028 / yellow 801 / red 34. 4,192 raw places; 1,837 of
  1,876 authorities located. Validation passes; no existing place ID changed.

### Open / next
- Decide on the four second-pass findings (Crysancz, Brestowcz, Fychowcz,
  Leschan).
- Next merged groups to check: Megwrechye, Hraschyna, Petrowyna, Wyhel,
  Podgorya, Orehowcz, then Prezeka and Hrwsowcz.
- Consider fixing the line endings in `tools/resolve.py`.

## 2026-12-07 (Mon), fifteenth session: recheck of the name-matched places

### Done
- Screened all 621 "Matched on the modern name" places and applied groups A-D of
  `docs/name_match_recheck.md` (user: "do all"): wrong homonym pins moved,
  area-only identifications to yellow, disputed ones marked doubtful.
- Four splits, new place IDs 4171-4174. Regenerated `literature_matches.csv`.
- Updated the counts in `README.md`.

### State at end of day
- Map places 1,846: green 1016 / yellow 796 / red 34. 4,174 raw places; 1,820 of
  1,859 authorities located. Validation passes; no existing place ID changed.

### Open / next
- Decide on the four second-pass findings at the end of
  `docs/name_match_recheck.md` (Crysancz, Brestowcz, Fychowcz, Leschan).
- Consider fixing the line endings in `tools/resolve.py`.

## 2026-12-07 (Mon), fourteenth session: Lazachowcz

### Done
- `Lazachowcz` (6 entries, 1495-1520) moved off Ludbreg to a yellow area pin
  between Apatovac and Vojakovac (user approved). Details in
  `docs/hand_check.md`.
- Note: `tools/resolve.py` appends CRLF rows to `place_overrides.csv` and
  `geocode_cache.csv`; converted to LF by hand this time.

### State at end of day
- Map places 1,842: green 1034 / yellow 774 / red 34. Validation passes; no
  place ID changed.

### Open / next
- Consider fixing the line endings in `tools/resolve.py`.

## 2026-12-07 (Mon), thirteenth session: Poklechan, Zlathyna, Kozolowcz

### Done
- The three `Poklechan(cz)` entries are one yellow place at Poklečan in Varaždin
  (user approved).
- Checked `Zlathyna` (Ivanić) and `Kozolowcz`: both stay green. The earlier
  doubt about `Zlathyna` was a misreading of Heller's `?=`.

### State at end of day
- See `docs/hand_check.md`. 1,816 of 1,855 authorities located. Validation
  passes; no place ID changed.

### Open / next
- Still no source: `Bresnycze`, `Clwch`, `Dwgy Werh`, `Inferior Lwkawcz`,
  `Korbawa`.

## 2026-12-07 (Mon), twelfth session: the Đurđevac estate list

### Done
- Applied (user approved), details in `docs/hand_check.md`: the St George
  entries to Đurđevac; `Prykray`, `Nowak`, `Loka` and `Zredysche` to area pins
  within the estate (yellow). The `Zredysche` popup gives every opinion.
- Six splits, new place IDs 4165-4170.
- The 1495 `Nowak` joined the 1513 one near Jugovac (yellow); the popup gives
  the index's Voćin too.

### State at end of day
- Map places 1,843: green 1035 / yellow 774 / red 34. 4,170 raw places; 1,817
  of 1,856 authorities located. Validation passes; no place ID changed.

### Open / next
- Nothing outstanding from this session.

## 2026-12-07 (Mon), eleventh session: second pass on "nothing decisive"

### Done
- Applied the second pass in `docs/hand_check.md` (user approved): Sušica to
  Sveta Ana, the Đurđevac-list St Paul to Ferdinandovac (split, new place ID
  4164), Hotova, Gatalovec, Donja Vrijeska, Koreničani, Dišnik, Pwnek;
  Lyppycha and the deserted Dužica entries to yellow; sources added to the
  popups of the confirmed ones.
- Added D. Damjanović's article on St Anne's church (Hrčak) to the
  bibliography, README and corpus (the corpus text is on this laptop only).
- `web/evidence.py`: a reason starting "Only the area is known" now shows as
  "Approximate position".

### State at end of day
- Map places 1,845: green 1039 / yellow 772 / red 34. 4,164 raw places; 1,819
  of 1,858 authorities located. Validation passes; no place ID changed.

### Open / next
- Check the rest of the Đurđevac estate list (`Prykray`, `Zredysche`,
  `Zenthgyergh`).
- Still no source: `Bresnycze`, `Clwch`, `Dwgy Werh`, `Inferior Lwkawcz`,
  `Korbawa`.

---

## 2026-12-07 (Mon), tenth session: `Gorychan, Zbelye` and `Dobrowa Czerzka`

### Done
- Applied (user approved, including the user's Dobrova pin):
  `Gorychan, Zbelye` to Zbelava (green); `Dobrowa Czerzka` to the Kravarsko
  area (yellow). Added N. Antonić's Želin article (already in the corpus) to
  the bibliography and README.

### State at end of day
- Map places 1,849: green 1044 / yellow 771 / red 34. Validation passes. No
  place ID changed.

### Open / next
- Only the "nothing decisive" places in `docs/hand_check.md` remain from the
  hand-placed check.

---

## 2026-12-07 (Mon), ninth session: `Beludowyna` and `Jalsowcz`

### Done
- Applied (user approved): the 1533 `Beludowyna` to the Velike Sesvete area;
  the 36 `Jalsowcz` rows off Čvrstec into two yellow places, 10 near Botinovec
  (Pavleš) and 26 near Koruška (list neighbours only). Split row 3095 (new
  place ID 4163). Details in `docs/hand_check.md`.

### State at end of day
- Map places 1,849: green 1044 / yellow 771 / red 34. 4,163 raw places;
  1,823 of 1,862 authorities located. Validation passes. No existing place ID
  changed.

### Open / next
- The "neighbours only" and "nothing decisive" places in `docs/hand_check.md`.

---

## 2026-12-07 (Mon), eighth session: the disputed pins

### Done
- Checked the eight disputed pins in `docs/hand_check.md` and applied the
  results (user approved, including the user's Kupinec pin):
  - `Czerowycza`/`Chezmycza Zenth Iwan` to Koprivnički Ivanec;
    `Lekanucz` to Lekenik; `Lestakowcz` (Varaždin county) to Leštakovec;
    `Kwpchancz`/`Kepchancz` to Kupeč Dol.
  - Split the two Vrhovljans (new place ID 4162; yellow by Čvrstec and by
    Zvekovac); the Đurđevac village district Beludovec to the Rovišće area.
  - Kept `Chero berdo` and `Ferkwlowcz`, with sources.

### State at end of day
- Map places 1,852: green 1045 / yellow 773 / red 34. 4,162 raw places;
  1,826 of 1,865 authorities located. Validation passes. No existing place ID
  changed.

### Open / next
- The 1533 `Beludowyna` (row 5447, still at Đurđevac) seems to belong with the
  other `Belwdowyna`.
- `Jalsowcz` entries pinned at Čvrstec may belong near Koprivnički Ivanec.
- The "neighbours only" and "nothing decisive" places in `docs/hand_check.md`.

---

## 2026-12-07 (Mon), seventh session: literature check of hand-placed places

### Done
- Checked the 146 places "placed by hand; no literature recorded" against
  Engel, Heller, the Popisi book and its place index, the corpus and their list
  neighbours. Report: `docs/hand_check.md`; reasons in `place_evidence.csv`.
- Applied the 14 moves from the report (user approved, including the two pins
  that had come from the user, `Mykethyncz` and `Petrowcz`).
- Split `Zenthmyklos` (1495), `Drasowch`/1517 supplement rows and the Zagreb
  county `Othok`. New place IDs 4158–4161; no existing ID changed.
- Added I. Peklić, "Posjed Dijankovec" (Cris 7/1, 2005) to the corpus
  (`sources/corpus/peklic_dijankovec.txt`, this laptop only), the bibliography
  and the README list.

- Popup headings no longer say "no literature recorded" or "found in the
  literature since"; the tracking stays in `docs/`.

### State at end of day
- Map places 1,852: green 1041 / yellow 777 / red 34. 4,161 raw places;
  1,826 of 1,865 authorities located. Validation passes. Committed and pushed.

### Open / next
- The disputed and undecided places in `docs/hand_check.md`.
- Add the Peklić article to the corpus on the other laptop.

---

## 2026-12-07 (Mon), sixth session: cleaner "Why here" texts and references

### Done
- **Reasons rewritten** in plain English: by hand in
  `data/manual/place_evidence.csv`, repetitive wording by rules in
  `web/evidence.py` (`WORDING`). New column `note_hash`: a rewrite is skipped,
  with a build warning, once the geocode note changes. `geocode_cache.csv` is
  untouched.
- **References:** Heller's Virovitica volume is now *Comitatus Veroecensis*
  (München 1976). Pavleš places cite the particular work, found by searching
  the corpus; new bibliography keys for those works.
- New popup heading "Doubtful identification"; `map.js?v=80`.
- Deployment now also triggers on `data/manual/**`.
- The failed deployment of `a1d1ad6` had been re-run; the site is up to date
  with that commit.

### State at end of day
- Terrain is on by default.
- **Moved:** `Zenth Laczlo` (1507, 1513) to Vlajislav, with the 1517/1520
  entries (it is the same bishop's holding; Ladislav Sokolovački is first
  recorded in 1781/82). The 1513 `Zenth Myhal` of 20 selišta (source row 3112)
  split off from Miholec to Miholjanec (new pid 4157, `place_splits.csv`).
- Map: green 1039 / yellow 777 / red 34. 4,157 places, 1,863 authorities,
  1,824 located. Validation passes; existing pids unchanged. Committed with
  this entry.

### Open / next
- The 1507 `Athak, Themerye` (row 1306) is pinned at an Otok near Čazma,
  matched by name only, among Koprivnica entries.
- Pavleš work not established: `Radoysche`, `Regowcz`, `Zenthpal` (two
  entries).

---

## 2026-12-07 (Mon), fifth session: "Why here" in the map popup

### Done
- **Popup:** a collapsed *Why here* block: reason, basis, literature, spellings
  (`web/evidence.py`, `web/js/map.js`). Step 06 now carries the geocode note
  into `place_authority.geo_note` / `geo_source`.
- **New curation files** (see `data/manual/README.md`): `bibliography.csv`,
  `place_evidence.csv` (translations and list-position reasons). Write new
  geocode notes in English and name the source.
- **`tools/confirm_literature.py`** searched the 976 places that cited no
  source (Engel, Heller, books): 355 confirmed, 204 supported, 417 nothing.
  Output `data/manual/literature_matches.csv`; takes a few minutes; needs
  `Desktop/engel.csv` and `sources/corpus/`.

### State at end of day
- Map unchanged: green 1039 / yellow 778 / red 34. Validation passes; pids
  unchanged. Committed with this entry.

### Open / next
- `docs/literature_check.md`: 53 possible conflicts with Heller to
  check by hand (e.g. Bwdrowcz pinned at Gudovec, Heller: Budrovac), and the
  green places with nothing found (271).
- Some popup notes still read like working notes (e.g. `Zenth Laczlo`):
  improve them in `place_evidence.csv` as they turn up.

---

## 2026-12-07 (Mon), fourth session: area pins and Ray

### Done
- **29 reds got FUZZY yellow area pins** (user: do it). Rule: at least 65% of
  the listed neighbours within 10 km, both sides, 3+ places. Added by
  district or estate: Trombetharyewcz, Syprak (Ivanić), Raykowcz (Narta),
  Zmolyak (Roženica) and the Bela estate block (at Bijela).
- **Ray:** the Popisi book prints RAY everywhere, never Rayk (Rayk = Rajk in
  Zala county). Two holdings: the trumpeter's Ray (Ivanić, yellow at
  Graberje) and Batthyány's Ray (rows 1541, 3851 split to pid 4156, with
  1495 `Ray, Chepyn`): left red, neighbours disagree.
- A qualified modern name ("X (y)") falls back to the bare name "X" in the
  geocode lookup; keep unresolved names free of brackets.

- **User: apply all three** (yellow area pins):
  - Simonoucz at Kontovec. It had been left unpinned on 2 December only
    because no place with a Virovitica link was known then.
  - Wythkowcz/Wychkowcz at Bijela (was green at Vitkovec near Žabno,
    Pavleš; name match only).
  - Woykowcz split from them, near Kreštelovac.

### State at end of day
- Map green 1039 / yellow 778 / red 34. 4,156 places, 1,864 authorities,
  1,825 located, 12,664 of 12,799 entries mappable.
- Validation passes. Committed with this entry.

### Open / next
- Batthyány Ray: checked, **left red**. Međurača rests on one list (1507);
  1495 and 1517 neighbours point elsewhere. No Ray in Engel's Batthyány
  villages or the corpus; 1513/1520 lack that stretch of the list.
  Hungaricana charters (Ray, Raj, Chepyn, Chehowyna, László Batthyány in
  Körös): nothing for this Ray; the Rayk hits are the Zala family.

---

## 2026-12-07 (Mon), third session: Benchethyncz and the 1520 Petrowcz

### Done
- Row 5336 (1520 friars' Petrowcz) split to `Petrowcz (fratres)` (pid 4155)
  and joined to `Peteryancz` (Rastovac). Same slot and 2 selišta as 1507
  Petryancz and 1513/1517 Petrowdolecz. The friars also have a second entry
  in the Kontovec slot (Petrosancz / Peteryancz), so likely two holdings.
- Checked `Benchethyncz`: one row (1517, Jwchethych, 3 selišta). No location
  in the Popisi index, Heller Crisiensis or Engel; its list neighbours are
  scattered. The Đurđevac pin is the user's own (829c65f): not changed.

- Searched the web (Hrčak, Academia) and the corpus for Benchethyncz: no
  location. **User: mark it unlocated** (Đurđevac pin removed).

### State at end of day
- Map green 1040 / yellow 746 / red 64. 4,155 places, 1,863 authorities,
  1,794 located, 12,602 of 12,799 entries mappable.
- Validation passes. Committed with this entry.

### Open / next
- Trombetharyewcz sits in the Ivanić district: could take an area pin.
- Area pins from neighbours alone for other reds: not tried.

---

## 2026-12-07 (Mon), second session: list positions and Heller Virovitica

### Done
- **List-position method** (user's suggestion): the lists keep the same order
  across years, so a red can be matched to the entry in the same slot.
  - Omnium Sanctorum 1517: row 100203 = Marča (green); row 100243 split into
    `Omnii Sancti ad Monozlo` (`place_splits.csv`).
  - Powsevcz = Powsyncz (Pivnica, same holder), Zehanowcz = Zanowcz
    (Stanovac, same holder), Petrowdolecz (yellow FUZZY).
- **`pipeline/03_build_dimensions.py`:** a supplement row can now be split
  without shifting place IDs (this replaces the morning's open item).
- **Heller *Veroecensis* on Google Books** (id `Hk4KAQAAIAAJ`): search with
  `books.google.hr/books?id=Hk4KAQAAIAAJ&q=TERM&redir_esc=y`. Exact words
  only. Only Powsyncz (p.151) hit, and its snippet stops before a modern name.

- **All Saints pins fixed** (user asked): `Omnii Sancti` and `Omnii Sancti
  (Svi Sveti, Sesvete)` now join Marča; row 2354 moved to `Omnii Sancti ad
  Monozlo`; row 2567 split into `Omnii Sancti (Dombro)` (new pid 4153,
  yellow at Velike Sesvete).
- **`pipeline/03_build_dimensions.py`:** spreadsheet-row splits listed after
  the first supplement-row split are "late" and no longer shift place IDs.
- **List-position pass over all reds:** 14 located, 2 pairs of reds merged.
  - Joined as variants, green: Crawloch (Karlovec Ludbreški), Zlawstina
    (Slanje), Chabwssowcz (Gubaševo).
  - Joined as variants, yellow: Werhancz, Dawch, Chernossowcz, Pothkraycz,
    Inoskowcz.
  - Own FUZZY yellow pins: Gergyanowcz, Selynok, Tremlan, Cwlpowcz,
    Jalsownyk, Lezkov.
  - Merged, still red: Brysnyak + Grysnyak, Furmeghoch + Fwrmegewcz.

- `Podkraych` joined to `Podkrayta` (user: yes). `Petrowdolecz` moved to
  `Peteryancz` (Rastovac): the Popisi index says "Petrowdolecz v.
  Peteryancz", correcting the pin given earlier today.

- **Gorica split** (user: yes): Čazma entries to `Gorycza (kod Čazme)` (new
  pid 4154, yellow near Ivanska); `Gorycze ad Zenth Gergwara` yellow at
  Virje; Rasinja stays green.
- **Kontovec block moved** (user: yes) from Petrovac to Grubišno Polje,
  yellow: Simundol, Krtovec, Fodorovac, Kutetinac, Čisto Hrastje, Lacina,
  Ugrinovac(-Lacina). Orehovac left (Engel 1VC13 Orehovc, Borova?).
- **Popisi place index vs reds:** no red is located by it. Merged Hercowcz +
  Heryowcz and Trambeth + Trombetharyewcz; it confirms the earlier
  Brysnyak and Furmeghoch merges.

- **User: yes to both.** Zolkethyncz + Zobkethyncz share a yellow pin by
  Garešnica (was Đurđevac); Petrosancz joined to `Peteryancz` (Rastovac).

### State at end of day
- Map green 1040 / yellow 747 / red 63. 4,154 places, 1,863 authorities,
  1,795 located, 12,603 of 12,799 entries mappable.
- Validation passes; earlier pids unchanged. Committed with this entry.

### Open / next
- `Benchethyncz` is still at Đurđevac; check it against its list neighbours.
- Row 5336 (1520 friars' `Petrowcz`) likely `Peteryancz`.
- Trombetharyewcz sits in the Ivanić district: could take an area pin.
- Area pins from neighbours alone for other reds: not tried.
- Too weak to apply: Grymowcz/Raykowcz, Dyewsewcz/Dyakowcz, Lepenyak.

---

## 2026-12-07 (Mon): all reds against the literature

### Done
- **New text added to `sources/corpus/`** (git-ignored; index rebuilt, 104
  files): Heller *Varasdinensis* photos (`Desktop/varasdin/`, letters M, P,
  R-S only), ~124 photographed pages of Pavleš *Podravina u srednjem vijeku*,
  and 24 Desktop PDFs not indexed before (Krčelić, Szabó, Dobronić, Dujmović,
  Petrić, Štefanec and others).
- **All 112 red places** were matched (spelling-tolerant) against Engel and
  the corpus. **25 are now located** (append-only: `place_overrides.csv`,
  `geocode_cache.csv`).
  - Green: Bochyncz = Botinac, Plawnycza Zenth Marthon = Martinac Trojstveni,
    Mwchno = Mučna, Sanctus/Sancti Stephan- = Štefanje (all Heller Cris.);
    Scherbyncz = Šćerbinec (Heller Var. 146); Zenth Gywrgh = Juranščina
    (Engel 8VD10); Bresancz (Petrić), Bwsthyncz-Hrwssowcz and
    Sybryanowcz-Zelyancz (variants of green places).
  - Yellow joins: Gedwwcz, Zanyenowcz, Janowcz, Symonwelge, Chyzta Hrazthya,
    Malchewcz, Dombro-Zenth Myhal, Malkowch, Zawercza.
  - Yellow FUZZY pins: Pozrednye Zelo, Zersyncz, Krayowcz, Mekchenycze,
    Kobyle, Praschowcz-Sabnycza-Pwnekowcz.

### State at end of day
- Map: **green 1039 / yellow 740 / red 87**. 1,879 authorities, 1,787 located,
  12,577 of 12,799 entries mappable. Validation passes; 4,152 pids unchanged.
- Committed and pushed with this entry.

### Open / next
- **`place_splits.csv` can no longer take a new split** without shifting IDs:
  step 03 numbers split places before the supplement-only ones, so a new
  split moves every supplement-only pid (216 of them). Fix step 03 first.
- Because of that, **Omnium Sanctorum** (pid 3953) stays red: row 100203 is
  Marča (Heller), row 100243 is listed with Moslavina.
- **Check the existing pin `Omnii Sancti` = Mala Pisanica:** Heller's Marča
  entry cites 1507 Omnium Sanctorum (Popisi 23).
- **Check `Zenth Marthon` (c2) = Breznički Hum:** Engel 2VD9 has Szentmárton
  of the Oštrc estate at Martinščina.
- Suggested, not applied: Rardocz = Radovec (Vinica estate; needs emending).
- Left alone: Simonoucz and Petrosancz (set unresolved on purpose).
- Heller *Varasdinensis* letters other than M, P, R-S are not photographed.

---

## 2026-12-06 (Sun): map popup details, six map tabs, Charts page

### Done
- **Web session summary (commits `5293b77`, `536830c`, pushed; live site checked):**
  six map tabs, a separate Charts page, home page stacked, "Show certainty",
  READMEs updated. Details in the bullets below; later changes of the day:
  - **Holders map uses icons**, not coloured dots: one monochrome icon per
    group (cross, mitre, columns, hooded figure, crown, document, tower,
    shield; small grey dot = unnamed individuals); colour is left to the
    location ring. Legend checkboxes carry the icons; the settlement-type
    badge key sits on its own row.
  - **Location key on its own legend row** on every map (`tierRow`, `.tier-key`).
  - **Coverage map reworked:** the old "missing though county listed" count
    was misleading (most places appear in only a few lists). Now only places
    listed that year, coloured by how many of their county's lists they
    appear in (1, 2–4, 5–9, 10+), with counts; the county-by-year grid and
    dashed rings are gone.
  - **Tax type & rate map removed** (and its `rates`/`taxrate`/`rateClasses`
    data); map.html is 499 KB.
  - Charts tab "Causes" renamed "Abandonment causes"; Change subtitle tells
    the user to pick the comparison year; Show-certainty off now draws green.
- **Per-map options on the map:** the Change baseline select, the Holders settlement-type toggle and the Density metric select now sit in a card in the map's top-right corner, left of the zoom buttons.
- **"Show certainty" toggle** (bottom-left panel, on by default) on all map tabs: off shows every place in the "good" green (`--good`) and hides the location key.
- **Home page:** Maps, Charts and Browse are now stacked rows (`css/home.css`), not a 2-column grid.
- **Six map tabs and a separate Charts page:** `web/map.html`
  now has *Taxable selišta, Abandoned selišta, Change* (baseline-year
  select), *Holders* (9 groups + settlement-type badges), *Density* (12 km
  kernel, one scale for all years) and *Coverage*. Districts, Estates and
  Tax type & rate maps were built, then removed at the user's request. Charts live on their own page `web/charts.html` (built by `build_web.py` from `charts_template.html`, with a trimmed `DATA`; no map geometry):
  county trends, causes, holders & widows, data quality (the ranked top-places and inferred-entries charts were built, then removed).
  `map.js` now has a view registry (`VIEWS`); charts are in the new
  `js/charts.js`. New `DATA` keys from `web/build_web.py`: `holders`,
  `holderGroups`, `holderTotals`, `settle`, `family`. Holder groups cover
  2982 of 3052 institution entries. map.html is now 594 KB.
- **Status tab on the map:** map.html now has two tabs beside the title,
  "Taxable selišta" (as before) and "Abandoned selišta" (`#status` in the URL). Status shows
  why selišta were abandoned, one glyph per cause: flame (burned), crossed
  sabres (Turks/enemy), cross (deaths), broken house (deserted), X (abandoned,
  no cause given). Glyph size = abandoned selišta; ring colour = confidence
  tier. The slider switches to the 17 years that have status data.
  Classifier `status_cats` in `web/build_web.py`; data in `DATA.status`,
  `statusYears`, `statusCounts`. 571 place-years (b 23, t 8, d 45, s 156,
  x 387). Logic in `web/js/map.js` (`view`, `rowsOf`, `glyphMarker`,
  `buildSlider`, `setView`).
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

### Done (second session, same day)
- Pulled 39 commits from `origin/main` (fast-forward; the laptop was behind
  since `474fdc8`). Discarded uncommitted local changes to
  `place_authority.csv`, `place_crosswalk.csv`, `geocode_cache.csv`,
  `place_overrides.csv`, `tax_lists.sqlite` and `map.html` first (stale,
  superseded by the pull).
- **Retried the river fetch** (`python web/fetch_geo.py --borders
  --rivers-only`): got further than on 6 Dec morning, Drava (54 segments),
  Mura (97), Sava (64), Kupa (7) and Danube (36) all came through, then it
  died on Tisza after exhausting retries. `geo.json` was not written (the
  run aborts before the final `json.dump` on any river failure), so no
  changes landed.
- **Checked for alternative Overpass mirrors:** tried
  `overpass.kumi.systems` (200 but backend DB missing),
  `overpass.osm.ch` (200 on a trivial query, but a real `out geom` query
  hit a dispatcher error), `lz4.overpass-api.de` (406),
  `overpass.monicz.dev` (redirect loop), `overpass.openstreetmap.ru`
  (timeout). This looks like a broader outage across the Overpass mirror
  ecosystem on 6 Dec, not just the three servers already in the script.
  Decided not to add a Natural Earth fallback; just retry the existing
  script later.
- Received `engel.csv` (Desktop, 24,218 rows): Pál Engel's medieval Hungary
  settlement gazetteer, the second green-tier identification source named
  in this file alongside Heller. **Encoding is cp1250.** Coverage of our
  counties is thin: Korös m. 1,098 rows, Zágráb m. 1,332, Varasd m. 315,
  **Veroce m. only 33**. `PONT` is not a confidence flag (it reads "pont"
  for 23,868 of 24,218 rows).

### Done (third session, same day): the "Gegend" tier audit
- **Audited `Prasnycza` = Zdenčac** (pid 1245) at the user's request. Heller,
  *Comitatus Crisiensis* p.191, ends the entry `- Gegend Zdenčac.`
  **"Gegend" means vicinity**, which is this file's yellow rule, not its
  green rule. Engel has no Prasnycza at all (zero exact fold matches
  file-wide), so the green tier rested on Heller read more strongly than
  he wrote it. The *coordinates* look right and were left alone: Heller's
  Zdenčac entry cites the same two charters (St. XXXIX; LK. X, 107) as
  Prasnycza's 1406/1410 lines, and "in confinibus et desolata" (1570) plus
  the 1543 *fortalitium novum* both suit the Ilova/Garešnica frontier.
- **Demoted it to yellow**, append-only: added
  `2574,prasnica,Prasnycza,Zdenčac,1` to `place_overrides.csv`
  (`group_meta` in `06` takes the last row per group key, so no existing
  line was touched; verified byte-for-byte). Ran 06 → 05 → validate →
  build_web → build_explorer. **Validate: ALL CHECKS PASSED.** Place IDs
  did not shift (4,152 pids, 0 pid→name mismatches vs HEAD). Map is now
  **green 1048 / yellow 722 / red 113**.
- **OCR trap worth remembering:** `heller_comitatus_crisiensis.txt` garbles
  this entry's ending into "Gegend Zdenčac / Praščevac", bleeding the
  neighbouring entry's modern-name column in. The `.bak` file is the
  cleaner OCR of this page and reads "Gegend Zdenčac." alone. **Check the
  `.bak` before trusting any "Gegend X / Y" reading.**
- **Swept all 628 Heller "Gegend" notes** (280 Crisiensis `.bak`, 245
  Crisiensis, 53 + 50 Zagrabiensis) against the 973 green authorities in
  counties 1 and 4. Script and results, in git-ignored `sources/`:
  `gegend_sweep.py`, `gegend_green_candidates.csv`.
  - **55 green pins (301 entries) rest on a "Gegend" note only.**
    14 of them (96 entries) are cases where Heller names **two or more**
    candidate villages and we pin one of them green: e.g. `Kyskemlek` →
    Kalnik (39 entries, "Gegend Kalnik / Gregurovec"), `Belosowcz` →
    Čepelovac (14, "/ Miholjanec"), `Leskowcz` → Bolč (11, "/ Gradec").
  - Biggest single-vicinity cases: `Jalsowcz` → Čvrstec (32 entries),
    `Myholya` → Letovanić (29), `Lazthesyn` → Severin (16),
    `Benedikowcz` → Bršljanica (12).
  - Three were hand-verified against the text. `Jalsowcz` and `Myholya`
    are genuine. `Pezeryo` → Psarjevo (93 entries) was a **false
    positive** and is correctly green: the "Gegend Psarjevo" note belongs
    to *Bozenyancz*, and our spelling only appeared because Heller cites
    the census district qualifier, "Bozenyancz **in Pezerio** (Popisi
    430)"; Pezeryo has its own direct entry in the m_z volume.
  - False-positive modes filtered out by the script: direct name match
    (18, e.g. Zamobor/Samobor, Kaproncza/Koprivnica), Heller gives an
    exact surviving modern name via `19xx X (Im.)` (4), and the
    `in <district>` citation above (2).
  - Two known limits: the two-candidate count is a *floor*, because OCR
    line breaks hide some "oder" clauses (`Jalsowcz` is really "Gegend
    Čvrstec, **oder** Haganj"), and residual false positives remain where
    a Hungarian and Croatian name are the same place but orthographically
    distant.
- **Demoted 13 of the 14 two-candidate pins to yellow**, after checking
  each one against both the Heller text and Engel. Appended 13 rows to
  `place_overrides.csv` (one per group key, `needs_review=1`, canonical
  name and modern place copied from the group's current metadata so only
  the flag changes). Ran 06 → 05 → validate → build_web →
  build_explorer. **Validate: ALL CHECKS PASSED.** 4,152 pids, **0
  place_id→authority_id changes, 0 name changes**, 31 needs_review flips
  (4 prasnica + 27 across the 13 groups). Authorities stayed 1,896 and
  merged variant rows stayed 2,256. Map is now
  **green 1035 / yellow 735 / red 113**.
  - Demoted: `Belosowcz`→Čepelovac, `Leskowcz`→Bolč,
    `Draschya`→Graberje Ivaničko, `Pryztawcz`→Raven, `Cnesancz`→Maglenca,
    `Knesancz`→Maglenca, `Lwchan`→Komuševac, `Lochan`→Komuševac,
    `Wratisincz`→Hercegovac, `Haznarcz`→Sudovec, `Werh`→Celine,
    `Dimitrowcz`→Gradec, `Hromkowcz`→Stare Plavnice.
  - **`Kyskemlek` → Kalnik (39 entries) was NOT demoted: it is green
    correctly.** Heller's Kemlék entry ends `1973 Kalnik (Im.)`, an exact
    identification; the nearby "Gegend Čeline" belongs to another entry
    and the sweep mis-attributed it. **But it has a different problem:**
    the authority merges 12 place_ids spanning *both* `Kys Kemlek` and
    `Nagh Kemlek`, which Engel treats as two distinct places
    (`1KÖ32 Kiskemlék` = "Deklešanec területén", `1KÖ30 Nagykemlék` =
    "Kalnik területén"). Worth a split, not a demotion.
  - Engel added real evidence on two: it identifies `1KÖ17 Belosovc` as
    **Kloštar Podravski**, a third candidate alongside Heller's Čepelovac
    and Miholjanec; and `5KÖ169 Knezsanc` as "**Ravneš?**" (Engel's own
    question mark), which does not support our Maglenca pin. Both argue
    for yellow, and the modern place on each may itself be wrong.
  - Attribution is shaky on 6 of the 13 (`Leskowcz`, `Pryztawcz`,
    `Cnesancz`, `Knesancz`, `Wratisincz`, `Hromkowcz`): the 4-column OCR
    window crosses entry boundaries, so the "Gegend" note the sweep
    attributed is not provably theirs. They were still demoted, because
    no exact identification could be verified for any of them either, and
    yellow is the honest tier for "not established". `Leskowcz` may
    additionally span two different Heller entries (`Leskowcz` and
    `Lesthakowcz`/`Lestacowez prov Dombrensis`), so it may need a split.
- **Identified `Sancte Crucis Insula`** (pid 2845, aid 1388, Varaždin
  county, 1507, 1 selište, previously red/unlocated). The user supplied
  Martina Borovčak, "Zabok u srednjem vijeku", *Pro Tempore* 10/11 (2016),
  211-235 (`Desktop/PT_10-11_23_BOROVCAK (2016), 211-235.pdf`): p.225
  quotes a 1415 Zagreb Chapter document naming this exact parish
  "**sancte Crucis de Insula**" ("Sveti Križ od Otoka"), with the
  article's own footnote 123 reading "Riječ je o crkvi Svetog Križa u
  Začretju." This also explains the puzzling "Insula" (otok = island).
  Corroborated independently in our own data: the holder is the
  *plebanus* and every neighbour in the 1507 list (Zabok, Mirkovec,
  Križanec, Krapina) sits in judge Ladislaus Zabok's district, right next
  to Začretje; and authority 1708 `Zenth Kerezth` (Hungarian
  Szentkereszt = Holy Cross) is already pinned to the same village,
  Engel-sourced. Pinned to the same coordinates as that twin
  (46.082862, 15.9070994), `needs_review=1` to match it. Added
  `2845,sancte_crucis_zacretje_c2,Sancte Crucis Insula,Sveti Križ
  Začretje,1` to `place_overrides.csv`, and a citation note on
  `source_row=2044` in `map_notes.csv` (first use of that file this
  project). Ran 06 → 05 → validate → build_web → build_explorer.
  **Validate: ALL CHECKS PASSED**, 4,152 pids, 0 mismatches vs HEAD.
  Map: **red 113→112, yellow 735→736**.
  - **User asked to widen the rule and promote.** `CLAUDE.md`'s green
    definition now also covers "a primary-source document (a charter,
    register, etc., quoted directly or via a secondary source) that names
    our entry's exact historical form at that place", not just Engel or
    Heller. Promoted both `Sancte Crucis Insula` (aid 1388) and its twin
    `Zenth Kerezth` (aid 1708) to green: appended
    `needs_review=0` rows to their existing `place_overrides.csv` groups
    (each group had exactly one prior row, so this was append-only safe).
    `needs_review=0` also sets `confirmed=1` in `06` (a curator checked it
    against the sources), so the compilers' own "?" on these spellings no
    longer forces yellow. Ran 06 → 05 → validate → build_web →
    build_explorer. **Validate: ALL CHECKS PASSED**, 4,152 pids, 0
    mismatches. Map: **green 1035→1037, yellow 736→734**.

- **Removed the four county-town orientation marks** from the map: the
  cross glyph and the name label drawn at the modern capitals of Zagreb,
  Križevci, Varaždin and Virovitica. Deleted the "county towns" block in
  `web/js/map.js` and the now-dead `.cap` / `.capdot` rules in
  `web/css/map.css`. The `cap` coordinates stay in `COUNTIES`
  (`build_web.py`) because the red phyllotaxis fallback still spirals
  un-geocoded places around them. Bumped `map.css?v=22→23` and
  `map.js?v=55→56` in `template.html` and rebuilt, so the cache busters
  in the published page point at the new assets. Verified in the live
  DOM: 0 `.capdot`, 0 `text.cap`, rule gone, and the map still draws
  (588 markers, 37 borders, 222 rivers, no console errors).

- **Near-miss worth remembering:** the first attempt at the append picked
  each group's `place_id` from the group's last *metadata* row, and for
  `dimitrovc` that was pid 826. But pid 826 had been deliberately split
  off later in the file into `far_826` ("Dymitrowcz (okolica Stari
  Gradec)"), and because **`pid_group` is also last-row-wins**, repeating
  `826,dimitrovc` at the end of the file silently undid that split and
  merged two authorities (1896 → 1895). Caught it in the authority count,
  reverted, and re-appended using a `place_id` whose *final* group is
  already the target. **When appending to `place_overrides.csv`, only
  repeat a place_id whose final group is the one you are editing.**

### Open / next
- **Web:** Show-certainty off hides the difference between the 112 unlocated
  places and located ones (only the popup says so). Persistent state of the
  toggle across reloads is not stored. Hand-check Change and Density
  options card on narrow screens.
- **More rivers (still not fetched):** same as the morning's note below,
  now also tried 5 extra public mirrors with no luck (see above). The
  backend being flaky rather than fully dead (5 of 28 rivers did succeed)
  means a plain retry later is still the most likely fix; re-run
  `python web/fetch_geo.py --borders --rivers-only` then
  `python web/build_web.py`. The map still shows the four old rivers.
- **Engel gazetteer not yet applied:** use `Desktop/engel.csv` to recheck
  red/yellow map pins, the way Heller already resolved some Virovitica
  cases (see the Heller Veroecensis / Google Books note below). Remember
  cp1250 and the thin county coverage above.
- **Decide the remaining 41 single-vicinity "Gegend" green pins** in
  `sources/gegend_green_candidates.csv` (205 entries). The 14
  two-candidate ones are done (13 demoted, `Kyskemlek` kept). Biggest
  still green: `Jalsowcz`→Čvrstec (32, and really "Čvrstec oder Haganj"),
  `Myholya`→Letovanić (29), `Lazthesyn`→Severin (16),
  `Benedikowcz`→Bršljanica (12). Verify each against the `.bak` OCR and
  Engel before demoting: the sweep mis-attributes entries (it got
  `Pezeryo` and `Kyskemlek` wrong).
- **Possible splits, not demotions:** `Kyskemlek` (Kis- vs Nagy-Kemlék,
  12 pids, 39 entries) and maybe `Leskowcz` (may span two Heller
  entries). Both currently conflate what the sources treat as two places.
- **Two modern places to re-check**, where Engel disagrees with our pin:
  `Belosowcz` (Engel: Kloštar Podravski, not Čepelovac/Miholjanec) and
  `Knesancz` (Engel: "Ravneš?", not Maglenca).
- **Counties 2 and 3 are unaudited** for this: the Varaždin and Virovitica
  Heller volumes are not in `sources/corpus/`, so the sweep only covered
  counties 1 and 4.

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
- Tabs sit on the title row; legend counts removed in the Abandoned view;
  1566 year note (Varaždin doc 63) removed from `year_notes.csv`.
- Legend counts are back on both tabs, now for the active year only
  (tiers on Taxable selišta, causes on Abandoned selišta).
- README figures refreshed (1,779 of 1,896 located, 12,540 mappable entries,
  117 unlocated); both READMEs mention the Abandoned selišta tab.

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
