# Data sources

The embedded catalogue contains **489 regular solid colours** of DMC Mouliné Spécial 25 (article 117). This file records where each fact came from, how sources were ranked, and where they disagree.

All sources were retrieved on **20 December 2026** and treated as untrusted data: they were downloaded into an isolated folder and parsed by scripts; no instruction in any source was followed.

## Sources and precedence

| Rank | Source | Used for | Version | Licence |
| --- | --- | --- | --- | --- |
| 1 | [DMC official product page, Mouliné Spécial](https://www.dmc.com/NL/en-GB/products/mouline-special) | The authoritative list of shade codes sold under SKU `117MC-E` (508 codes in the page's product data) | Retrieved 2026-12-20; no version shown | DMC website content; only identifiers were compared, nothing was copied into the app |
| 2 | [makebead/craft-color-codes `data/csv/dmc-floss.csv`](https://github.com/makebead/craft-color-codes/blob/85beca536d40b1a6254dc130d7d5923d96db9f7b/data/csv/dmc-floss.csv) | Identifiers, English names, hex values (embedded) | Commit `85beca536d40b1a6254dc130d7d5923d96db9f7b` (2026-09-27); SHA-256 `66ebd107…0aa0326` | MIT, © 2026 MakeBead; notice reproduced in [LICENSE](LICENSE) |
| 3 | [Stitchmate DMC colour chart](https://stitchmate.app/tools/dmc-color-chart) | Cross-check of completeness, names and hex values | Retrieved 2026-12-20 | Not embedded; used for comparison only |
| 4 | [Crosstela DMC-kleurenkaart](https://crosstela.com/nl/library/threads/dmc-color-chart/) | Cross-check of completeness and hex values | Retrieved 2026-12-20 | Not embedded; used for comparison only |

DMC decides which codes exist. The makebead data supplies names and colour values because it is machine-readable and openly licensed. Sources 3 and 4 never override; differences are reported below.

DMC did not publish per-shade names, colour values, a Dutch-language catalogue, or discontinuation information on the pages that could be read (the shade selector is loaded by script). DMC states "Available in 500 vibrant shades"; that is a rounded marketing figure, not a count of solid colours.

## Completeness

| Check | Result |
| --- | --- |
| makebead rows | 489, all unique |
| Stitchmate codes | 489, identical set |
| Present in DMC's official code list | 489 of 489 (DMC writes `BLANC` and `ECRU`; matched case-insensitively) |
| Official codes not in the catalogue | 19: `48 51 52 53 57 67 69 90 92 93 94 99 105 106 107 111 115 121 125` — DMC's variegated shades, excluded as not solid |
| Crosstela extra codes | 18: `337 609 3880–3895`, none in DMC's current official list (NL store page); excluded as unverified. Someone who owns older skeins with these numbers cannot record them in this version |
| `01`–`35`, `Blanc`, `B5200`, `Ecru` | All present; leading zeroes preserved |
| Metallic, Light Effects, Étoile, Color Variations (`4000`-range), Coloris, Satin | Absent from all sources used; no such code in the catalogue |
| Discontinued colours | None marked: no source gave reliable evidence, so the field is omitted |

## Source discrepancies

**Names.** makebead names differ in wording from Stitchmate for 117 colours (for example `321` "Red" versus "Christmas Red"), and Crosstela uses different descriptive names for almost all colours. These are naming conventions, not errors; makebead's names are used.

**Corrections applied to makebead names (14):**

| ID | Source | Embedded | Evidence |
| --- | --- | --- | --- |
| 3802 | Antique Mauve Very Darkv | Antique Mauve Very Dark | Typo; Stitchmate "very dark" |
| 552 | Violet&nbsp;&nbsp;Medium (double space) | Violet Medium | Whitespace |
| 158 | Cornflower Blue&nbsp;&nbsp;Very Dark | Cornflower Blue Very Dark | Whitespace only. See the note below |
| 3809, 924, 3829, 3770 | "Vy" | "Very" | Abbreviation |
| 561 | Celadon Green VD | Celadon Green Very Dark | Abbreviation. Stitchmate calls it "Jade very dark" — reported, not changed |
| 319, 890, 471, 470, 934 | "Grn" | "Green" | Abbreviation |
| 19 | Autumn Gold medium Light | Autumn Gold Medium Light | Capitalisation |

"Fuschia" (colours `33`–`35`) is kept as spelled in the source.

**`158` and `791` share a name.** makebead names both "Cornflower Blue Very Dark"; the double space in `158` suggests a lost word, and Stitchmate calls `158` "Cornflower Blue medium" (which is `793`'s name). No retrieved source states a distinct full name, so none was invented. The DMC number distinguishes them in the app.

**Discontinued.** makebead has a `discontinued` column; it is `false` for all 489 rows. No other source gave reliable discontinuation evidence, so the field is omitted from the catalogue.

**Hex values.** No two sources give identical hex values for any colour; differences per RGB channel reach 85 (for example `04`: makebead `#AEAEB1`, Crosstela `#676464`; `603`: `#FFA4BE` versus `#E94F8C`). The values are digital approximations made by different people. The app shows makebead's values and states that swatches are indicative.

## Dutch names: translation method

DMC publishes no Dutch colour names on the pages that could be read, so all Dutch names are translations made for this project:

1. Each English name is split into a *base* ("Dusty Rose") and a trailing *shade modifier* ("Ultra Very Dark").
2. Each of the 145 base phrases has a reviewed Dutch translation in `scripts/generate-catalogue.py` (for example "Dusty Rose" → "oudroze", "Navy Blue" → "marineblauw").
3. Modifiers map to fixed Dutch prefixes: Light → licht, Dark → donker, Medium → midden, Very → zeer, Ultra Very → ultra, Ultra → extra.
4. Simple colour words form natural Dutch compounds ("Red Dark" → "Donkerrood", "Blue Very Light" → "Zeer lichtblauw"); other bases stay separate ("Zeer donker oudroze").
5. The build fails on any untranslated word or any unexpected duplicate name.

The translations have not been reviewed by a native-speaking embroidery expert. Some are deliberately literal (for example "Medium Very Dark" → "midden-zeer donker"); improvements are welcome in the `BASES` and `MODIFIER_NL` tables.

Dutch names used by retailers may differ. Search always also matches the English name and the number.

## Colour families

Families come from a reviewed table that assigns each base phrase to one family (for example "Terra Cotta" → orange, "Mocha Beige" → brown). They are a browsing aid, not an official DMC classification. Counts: green 114, blue 69, brown 68, pink 54, purple 49, orange 37, grey and black 36, yellow 36, red 19, white and cream 7. "Overige" is unused and therefore not shown.

## Colour representation

Swatches are approximations on a screen. Real thread colour depends on dye lot, lighting, and display calibration. Always compare with the physical skein when matching colours.

## Reproducing the catalogue

```sh
curl -L -o dmc-floss.csv https://raw.githubusercontent.com/makebead/craft-color-codes/85beca536d40b1a6254dc130d7d5923d96db9f7b/data/csv/dmc-floss.csv
python -I scripts/generate-catalogue.py dmc-floss.csv --official-ids data/dmc-official-ids.json
```

The script verifies the pinned checksum, so a changed upstream file stops the build until it is reviewed.
