# Check of the places "placed by hand; no literature recorded" (2026-12-07)

146 places had a pin but no source. Each was checked against Engel, Heller
(Križevci, Zagreb and Varaždin volumes), the *Popisi* place index, the other
books in the corpus, and its neighbours in the tax lists; a few web searches
added nothing.

- 75 have a source that agrees with the pin, or with its area. They are recorded
  in `data/manual/place_evidence.csv`.
- The rest are below: wrong or disputed pins, and places with nothing found.

**Applied the same day:** the 14 moves in the first table and the three splits.
The later sections are still open. "km" is the distance between the old pin and
the middle of the entry's neighbours in the lists.

## Moved: source and neighbours both pointed elsewhere

| Entry (years) | Was at | km | Now at | Source |
|---|---|---|---|---|
| `Zwha Mlaka`, `Zuha Mlacha` (1495–1517) | Mlaka near Rakovec | 105 | Suha Mlaka, Podravina | Engel 1KÖ85 |
| `Zenthmyklos` (1507–1513) | Donji Miklouš near Čazma | 80+ | Mikleuš near Slatina | Buturac no. 452. Engel 1KÖ87 gives a Szentmiklós at Mikleuš; the Popisi index says Donji Miholjac |
| `Bakowcza` (1507–1517) | Mali Bukovec near Ludbreg | 80+ | Donja Bukovica | Pálosfalvi (Bakolca, also written Bakowcha) |
| `Bancz` (1507–1517) | Baničevec | 63 | area of Kutina | Heller: mentioned with Kutina. Engel 1KÖ161 Banci = Batina |
| `Chakowcz` (1495–1517) | Čaklovac near Pakrac | 49 | near Pupelica | Engel 7KÖ169 (with "?"), Pálffy. `Chaktornya` stays at Čaklovac |
| `Mykethyncz` (1507–1533) | Mičetinec near Đurđevac | 37 | Martinec near Križevci | Buturac no. 441, Engel 90KÖ166 |
| `Ryeka` (1573) | Rijeka Koprivnička | 31 | Gornja Rijeka | Popisi index: "kod Kalnika" |
| `Jaztrebynzkywerh` (1574–1579) | Jastrebarski Vrh | 30 | area of Pokupsko | Heller Zagr. |
| `Kaptholowcz` (1517) | Ivanska | 29 | Repušnica | Engel 1KÖ114 |
| `Bwdrowcz`, Virovitica county (1507–1520) | Budrovac near Đurđevac | 28 | Budrovac Lukački | Engel 3VC1 |
| `Omelye` (1520–1596) | Omelja near Marča | 27 | Omilje at Blaškovec | Engel 4ZB30, Heller |
| `Bwdrowcz`, Križevci county (1495–1517) | Gudovec | 24 | Budrovac | Engel 1KÖ170, Heller |
| `Bigzaagh` (1517) | Božjakovina | 24 | Bisag | Engel 2KÖ130 |
| `Petrowcz` (1495, 1543) | Dijakovac | 74 | area of Raven (no village named) | neighbours; Popisi index: Križevci county |

## Split: one name covered more than one place

- `Zenthmyklos`: the 1495 entry is among the Miletinec entries (Popisi index:
  "kod Miletinca"); 1507–1513 belong near Slatina.
- `Drasowch`: 1495–1517 fit the pin at Dijakovac; the 1520 entries and the two
  1517 entries (source rows 100712, 100713) are among the Korenovo entries,
  where Heller and the Popisi index have a separate Draskovec. They are now
  joined to `Drasewcz` at Korenovo.
- `Othok`, Zagreb county: 1570–1579 belong near Pokupsko (Popisi index), the
  1517 entries near Kosnica and Zagreb, and only the 1509 one fits Samobor.
- The 1495 `Zenth Myklos` is now at Zlobochyna's pin (Heller cites it there).

## Disputed pins, checked and applied 2026-12-07

| Entry | Was at | Finding | Done |
|---|---|---|---|
| `Czerowycza Zenth Iwan` (1513–1576) and `Chezmycza Zenth Iwan` (1574) | Đurđevac, Čazma | Koprivnički Ivanec: Engel 1KÖ128, Pavleš (*Podravina*), Petrić; Buturac records the parish of St John of Cerovica. "ad Zenth Gergwara" names the estate it belonged to. The 1574 entry stands where `Czerowycza` stands in 1573 and 1576 | Moved to Koprivnički Ivanec, green |
| `Lekanucz ad Lwkawcz` (1509) | Lekanec near Lukavec | Lekenik: Heller cites this very entry; Engel 1ZB181 has Lekenik in the Lukavec estate in 1509. "ad Lwkawcz" names the estate, so the neighbours do not count against it | Moved to Lekenik, green |
| `Lestakowcz`, Varaždin county (1517–1596) | Šemovec | Leštakovec, 6 km away: Engel 7VD25 | Moved to Leštakovec, green; the joint `Lestakowcz, Zwhodol` entries stay yellow |
| `Wehowlan`, `Werhowlyan` (1507–1520), both pins | Vrhovac Sokolovački, Vrhovec Rakovečki | Two villages (Pavleš, "Čvrstec", *Cris* 10/1): one by Čvrstec, one in the bishop of Zagreb's Dubrava district. Our rows divide the same way; both pins are 16–39 km off | Split (new place ID 4162). Čvrstec rows (1512, 2576–2577; 4778, 100459, 100475, 100499) yellow by Čvrstec; Dubrava rows (1066, 2434, 2839, 5058, 100344) yellow by Zvekovac |
| `Belwdowyna`, `Belywdowcz`, village district of Đurđevac (1507–1520) | Đurđevac | Pavleš: Beludovec lay between the Konjska and Velika streams, near Rovišće; the 1517 and 1520 entries stand among Rovišće villages. Engel 3KÖ142 says Mosti, Heller the area of Đurđevac | Moved near Rovišće, yellow |
| `Kwpchancz`, `Kepchancz` (1568–1570) | Kupinec (your pin) | Heller cites these entries under Kupeč Dol, which is nearer the neighbours (4 km, not 9). Heller also cites the 1567 form under Kupinec | Moved to Kupeč Dol, green |
| `Chero berdo`, `Cherowoberdo` (1512) | Cerovo brdo (your pin) | Pavleš puts the Cerovo brdo estate at today's Osijek Vojakovački, where the pin is. Engel 6KÖ9 says Carevdar | Kept, sources recorded |
| `Ferkwlowcz` (1507–1582) | Frkuljevec Peršaveski (your pin) | Engel 12VD7 says Frkuljevec Mihovljanski, 2 km away; the neighbours fit both | Kept, sources recorded |

Found on the way, checked and applied the same day (new place ID 4163):

- **1533 `Beludowyna`** (row 5447, 1 selište, at Đurđevac). Not the Đurđevac
  village district: another holder, and it stands between `Garazdyncz`,
  `Thopolcha Zenthgergh`, `Wragowcz` and `Myndzenth`. Not the Čaglić
  `Belwdowyna` either, despite the Popisi index grouping them: that one stands
  by Bujovac and Subocka. Moved: area near Velike Sesvete, with the 1533
  `Garazdyncz`, yellow (weak: the neighbours are themselves only approximate).
- **`Jalsowcz` at Čvrstec** (36 rows, two different sets).
  - Rows 435, 438, 1294, 1295, 3095, 3116, 5173, 5176, 100622, 100624: Klobuk
    and Gregšić holdings, listed with St John of Cerovica, and the Glogovnica
    share. Pavleš (*Podravina*, p. 108 ff.) puts Jalšovec near Koprivnički
    Ivanec, probably along the stream from Botinovec to the Vratnec. Moved
    near Botinovec, yellow.
  - The other 26 rows (small nobles: Ozel, Teršek, Erwenczey and others) stand
    with Koruška, Glogovnica, Repinec and Križevci. No source found. Moved to
    the area near Koruška, yellow.
  - Nothing found supports Čvrstec for either set.

## Neighbours pointed elsewhere, checked and applied 2026-12-07

- **`Gorychan, Zbelye`** (1543, 4 rows, at Goričan, 24 km off). It is Zbelava
  (Engel 9VD25 Zbelava, Zbeljo). The same village is listed as `Zbelevo,
  Gorycza` in 1507 and `Zbelyo, Gorycza, Dolyancz` in 1517, and `Swpanych`, one
  of the 1543 owners, holds `Zbelyo` in 1553–1568. Goričan in Međimurje then
  belonged to Zala county (Engel 1ZL213). Moved to Zbelava, green.
- **`Dobrowa Czerzka`** (1507, 12 selišta, at Dobrova, 44 km off; the user's
  pin). Its owner Andrew Henning also holds Kravarsko, and it is listed right
  after it. A 1500 charter giving Henning's Želin estate includes Kravarsko and
  Cerje (N. Antonić, *Zbornik Odsjeka za povijesne znanosti HAZU* 39, 2021).
  Reading `Czerzka` as "of Cerje" is an inference; no source names this
  Dubrava. Moved to the area near Kravarsko, yellow.

## Second pass on the "nothing decisive" group, checked and applied 2026-12-07

### Moved

| Entry | Was | Now | Evidence |
|---|---|---|---|
| `Zwsycze`, `Zwsycza`, `Zwsycha`, `Zwzicha` (1507–1520, Đurđevac estate; 8 rows) | Đurđevac; Sveti Ivan Žabno area; Žunci | Sveta Ana by Đurđevac, yellow | Pavleš, Podravina, places Sušica on the stream by Sveta Ana, citing these lists |
| `Zenth Pal ad Zenth Gergwara` and the other St Paul rows of the Đurđevac list (rows 1325, 3124, 100653, 100676, 5204) | Đurđevac; Pavlovac | Ferdinandovac, green | Heller (Crisiensis) cites the 1507–1520 forms under Ferdinandovac |
| `Hothowo` 1507 and `Hothowa` 1513–1520 | Đurđevac; Begovača | Hotova stream west of Đurđevac, yellow | Heller: `?=` Hotova stream, belonging to Đurđevac |
| `Zenth Anna` (1495) | Dijakovac | St Anne's church, Donja Vrijeska, yellow | Pauline monastery of St Anne by Dobra Kuća (Damjanović, Buturac); listed among the Dobra Kuća entries |
| `Zenthmargith` (1507, 1517) | Međurača | Koreničani, yellow | Buturac no. 109: the St Margaret parish of Dobra Kuća was at today's Koreničani |
| `Kozolowcz` (1507) | Veliki Grđevac | Gatalovec, green | 1535 and later: `Kozolocz` alias `Gathaloucz` (Heller; Veliki Grđevac monograph) |
| `Brezyna` (1495, 1507, 1517) | Čaklovac | area near Dišnik, yellow | Neighbours only |
| `Brezyna, Chakowcz` (1513) | Čaklovac | with `Chakowcz` near Pupelica, yellow | Neighbours only |
| `Pwnek` (1507) | Đurđevac | same pin as `Pwnekowcz` | Heller cites both together ("area W–SW of Đurđevac") |

### Changed to yellow, pin unchanged

- `Lyppycha`, `Lypsycza`: green to yellow. Heller: area south-east of Čazma.
- `Pwztha Dwsycza`, `Hergowicza, Pwzta Dwsa`: green to yellow. Heller: it
  bordered Dužica.

### Pin kept, source added to the popup

`Totusewyna` ×4 (Heller, Zagrabiensis: Topolovac); `Gradacz Jampnycza` (Engel
1ZB103); `Zotezka` (Engel 11VD7, Golec family, who hold our entry);
`Domankwsowcz` and `Iwelowcz` (Heller: area of Grđevac); `Prychrethye` (Heller:
area of Dijakovac); `Sidynna`, `Sydyna` (Heller: area of Domankuš/Rovišće);
`Poklechan` (later changed to yellow, see the end of this file); `Zlathyna` in
Varaždin county (Adamček: a vineyard hill of the Oštrc estate).

### Still nothing

`Bresnycze` (Buturac only says the Voćin–Virovitica area), `Clwch`, `Dwgy
Werh`, `Inferior Lwkawcz`, `Korbawa`.

### Noticed on the way, not checked

- The rest of the Đurđevac estate list: checked and applied, see the last
  section.
- `Pwnekowcz`: Heller's area is about 35 km from its neighbours in the lists.

`Dyakowch` cites Peklić, who takes it to be Dijankovec; its neighbours are
around Miletinec, so the popup calls this doubtful.

## Đurđevac estate list, checked and applied 2026-12-07

| Entry | Was | Now | Basis |
|---|---|---|---|
| `Zenthgyergh` 1517 (2 rows) | near Brezovica Gradina | Đurđevac, green | Engel 1KÖ12; Popisi index |
| `Zenth Gerg`, `Zenthgerg(h)`, 1507-1520 (5 rows) | Sveti Đurđ | Đurđevac, green | same, and list position |
| `Prykray` | Prikraj Križevački, green | between Hlebine and Delovi, yellow | Pavleš (a guess) |
| `Nowak` | Novaki (Dubrava), green | around Miholjanec, yellow | Pavleš; Popisi index "by Prodavić" |
| `Loka`, `Loky` | Luka (Vrbovec), green | by Gornja Šuma, yellow | Pavleš; Heller says Pavlin Kloštar |
| `Zredysche`, `Zredyscze`, `Zeredyscha` | Gornje Sredice / Novigrad | north-east of Plavšinac, yellow | Pavleš, see below |

Opinions on `Zredysche` (all given in the popup):
- Gornje Sredice: Heller; Csánki (as reported by Pavleš); Engel 1KÖ142.
- Svetinjski Breg church ruin by Hlebine: Engel 14KÖ12 (Đurđevac estate).
- Near Novigrad Podravski: Buturac no. 326. Buturac no. 275 also links the 1501
  parish priest of Zredysche with St Ladislaus at Vlaislav.
- Srdinac by Novigrad: Brdarić; Plavšinac: Petrić (both as reported by Pavleš).
- Field name Sredice north-east of Plavšinac, by the Klisa church site: Pavleš.

The 1495 `Nowak` (row 82) joined the 1513 `Nowak` near Gornji Miholjac and
Jugovac (yellow), by its place in the list. The Popisi index puts it by Voćin;
the popup says so.

## Poklechan, checked and applied 2026-12-07

- `Poklechancz` 1507 (was Brezje Dravsko?) and `Poklechan` 1513, 1517 are now one
  yellow place at Poklečan in Varaždin, by list position, the Margrave as holder
  and the district name. Heller's area south of Brezje Dravsko seems to be a
  second village of the name; the popup says so.
- `Zlathyna` (Ivanić list) stays green: Heller's `?=` applies only to the 1461
  form, not to our entries.
- `Kozolowcz` stays green at Gatalovec (Heller; Engel 1KÖ131 = Brzaja).

## Lazachowcz, checked and applied 2026-12-07

- Moved from Ludbreg to a yellow area pin between Apatovac and Vojakovac (user
  approved). Ludbreg came from the holder (`plebani de Lywdbregh`).
- Pavleš, *Podravina* 8/16 (2009): Lazačovec, in the Kalnik district. No entry
  found in Engel or in Heller's Križevci volume. The exact position is estimated
  from the list neighbours.
