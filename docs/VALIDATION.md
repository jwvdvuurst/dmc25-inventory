# Validation

This file records what has been checked, how it was checked, and what has not been checked. Evidence statuses: **pass**, **fail**, **blocked**, **not-run**, **not-applicable**.

State: commit `9a86509` and later documentation commits, 2026-12-20. Tools: Python 3.13.5, Node.js 22.23.4, playwright-core 1.57.0 (pinned dev dependency) with Chromium 143 (build 1200) and WebKit 26 (build 2227).

## Summary

| Check | Result | Status |
| --- | --- | --- |
| Catalogue generation and data validation | 489 colours, all checks in the generator | pass |
| Data and static tests (`tests/test_catalogue.py`) | 18/18 | pass |
| Browser tests, Chromium (`tests/app.test.js`) | 42/42 | pass |
| Browser tests, WebKit (`tests/app.test.js`) | 42/42 | pass |
| Independent verifier review | accept-with-fixes; fixes applied | pass |
| Adversarial review and closure review | accept-with-fixes; findings and regressions fixed; one documented limit (A4) | pass |
| Physical iPhone, real Safari, VoiceOver | not available | not-run |

WebKit in Playwright is the engine Safari uses, but it is not Safari on iOS. It runs on a desktop with a simulated viewport and touch input. Passing tests there do not prove behaviour on an iPhone. See [Not verified](#not-verified).

## How to reproduce

```sh
python -I scripts/generate-catalogue.py <path>/dmc-floss.csv --official-ids data/dmc-official-ids.json
python -I -m unittest discover -s tests -p "test_*.py"
cd tests && npm ci --ignore-scripts && node --test --test-concurrency=1
```

The browser tests need locally installed Playwright browsers of the builds above. They start a loopback HTTP server and do not use the network.

## Requirements traceability

| Requirement | Evidence |
| --- | --- |
| One self-contained `index.html`, no frameworks, CDN, backend or analytics | static tests `test_single_file_deliverable`, `test_no_remote_resources`; browser tests fail on any request other than the page itself |
| Complete Mouliné Spécial 25 catalogue (489 colours, 01–35, B5200, Blanc, Ecru) | generator checks; `test_count`, `test_leading_zero_range_01_to_35`, `test_named_whites_present`, `test_every_id_is_an_official_dmc_shade`, `test_specialty_lines_excluded` |
| Dutch and English names | `test_names_complete`, `test_unique_ids_and_names` (one documented duplicate: 158/791); Dutch names are generated translations, not reviewed by a native speaker with thread expertise |
| Dutch interface, title "Mijn DMC borduurgaren" | `initial empty inventory and full catalogue` |
| One-tap ownership toggle, statistics | `mark and unmark ownership…`, `touch tap toggles a row…` |
| Persistence on the device | `persists after reload and after reopening` |
| Search (number, partial number, "DMC 310", Dutch, English, accents, case) | `search by number…`, `search responds quickly…` (under 20 ms) |
| Filters and sorting | `combined search, ownership filter and family filter`, `all sorting modes, natural numeric order` |
| Shopping list | `shopping list copies the filtered missing colours` |
| Export, import with merge or replace, confirmation | `export downloads…`, `export uses the share sheet…`, `import merge and replace…`, `replace always asks for confirmation`, `A2: …` |
| Invalid imports change nothing | `invalid imports are rejected…` (malformed JSON, newer schema, missing version, wrong types, markup in keys, legacy array with non-strings, deep nesting, bidi characters, other app, oversized file) |
| Reset with confirmation | `reset requires confirmation` |
| No silent data loss | `corrupted storage…`, `damaged data is quarantined once…`, `failed save is reported…`, `unavailable storage…`, `schema migration…`, `catalogue update keeps unknown owned identifiers`, `A1`–`A6` and `R1`–`R4/R5` tests |
| Mobile layout: 320–430 px wide, landscape, desktop | layout tests at 320×568, 375×667, 390×844, 430×932, 844×390, 1280×800: no horizontal scroll, touch targets at least 44 px, input text 16 px |
| Accessibility | `keyboard operation and accessible names`; contrast tests in light and dark mode; accessibility review during development |
| Content Security Policy | `test_csp_hashes_match_inline_code`, `test_no_dynamic_code_or_html_injection`, `test_no_inline_style_attributes_or_handlers`; the browser tests report CSP violations as console errors and fail on them |

## Data validation

Sources and their discrepancies are in [DATA-SOURCES.md](../DATA-SOURCES.md). In short:

- The makebead CSV (pinned commit and SHA-256) and Stitchmate list the same 489 identifiers.
- All 489 appear in DMC's own product list of 508 identifiers. The other 19 are variegated colours, which are a different product.
- Crosstela lists 18 more identifiers that are not in DMC's list. They are excluded.
- Hex values differ between every pair of sources, by up to 85 per channel. Swatches are labelled as indicative.
- 14 spelling corrections to English names are documented in the generator.

## Reviews

### Independent verifier

Verdict: accept-with-fixes, no critical or high findings.

| Finding | Status |
| --- | --- |
| V1–V11, V13, V14 | fixed in `6d5e2be` |
| V12, V15 (behaviour on a real iPhone) | moved to the manual checklist below |
| V16 | informational, no change |

### Adversarial review

Verdict: accept-with-fixes. No security exploit succeeded: no script injection, no data exfiltration, no prototype pollution, and no CSP bypass in either engine. It demonstrated data-loss paths.

| Finding | Severity | Fix | Status |
| --- | --- | --- | --- |
| A1: newer or damaged data from another tab overwritten | medium | every save re-reads storage; newer data locks saving; damaged data is copied aside first | closed (closure review) |
| A2: import applied a stale snapshot | medium | import compared and applied as an operation at that moment | closed (closure review) |
| A3: cross-tab update discarded unsaved changes | low | unsaved operations kept and replayed | closed (closure review) |
| A4: whole-record race between tabs | low | operations replayed on freshly read data | partly closed: ticks a few milliseconds apart are kept; truly simultaneous saves in two tabs can still lose a tick, because browsers synchronise `localStorage` between processes with a delay and offer no locking. Accepted as a known limit; one person cannot tap two tabs at once |
| A5: one bad stored entry emptied the inventory | low | bad entries skipped after copying the original aside | closed (closure review) |
| A6: permanent read-only state, misleading export | low | "set aside and continue" action; export warns | closed (closure review) |
| A7: loose legacy parsing, English engine errors, bidi echo | info | strict migration, Dutch messages, characters stripped | closed (closure review) |
| A8: shared origin on GitHub Pages; test hook ships | low | documented in INSTALLATIE and ARCHITECTURE; hook kept (it gives no more than any same-origin script has) | accepted risk |
| A9: catalogue hex not type-checked | info | `typeof` check | closed (closure review) |
| A10: unused `blob:` in `img-src` | info | removed | closed (closure review) |

The eight new and extended tests for A1–A7 were also run against `6d5e2be`. All 16 runs (8 per engine) fail there, so they detect the old faults.

The closure review re-ran the original exploits at `5126b20` in both engines and found five regressions from the restructure. All are fixed in `9a86509`; each has a test that fails on `5126b20` and passes now.

| Finding | Severity | Fix | Status |
| --- | --- | --- | --- |
| R1: "saving disabled" stayed after damaged data was copied aside and saving worked | low | lock cleared once the copy succeeds or a verified save happens | fixed |
| R2: Vervangen and Wissen removed stored numbers outside the catalogue while the dialog said 0 | low | summary and dialogs count and name those numbers | fixed |
| R3: an outdated damage notice stayed after another tab repaired the data | info | notice cleared on a clean read from another tab | fixed |
| R4: setting data aside started from an empty inventory | info | continues from this tab's inventory; the dialog states the number | fixed |
| R5: setting aside could remove a value written meanwhile without copying it | info | checks the stored value is the copied one, otherwise aborts and re-reads | fixed |

The R fixes have been tested but not re-reviewed by the adversarial reviewer.

## Not verified

These have **not** been tested. They need a real iPhone.

- Safari on iOS and the home-screen web app (status: not-run).
- VoiceOver (status: not-run).
- The iOS share sheet and "Bewaar in Bestanden" (status: not-run; only a stubbed `navigator.share` was tested).
- The home-screen icon from a data-URI `apple-touch-icon` (status: not-run).
- Downloads from the home-screen web app (status: not-run).
- Starting the app offline after it has been closed (status: not-run). The page works without a network once loaded; whether iOS shows it again offline after a restart depends on its cache.
- Private tabs: storage there is discarded when the tab closes, which the page cannot detect (status: not-applicable to automated tests; documented in the guides).
- Behaviour when iOS deletes website data after a period without use (status: not-run).

## Manual iPhone acceptance checklist

Do these on the iPhone that will use the app, in Safari (not a private tab), with the app on its final web address.

1. Open the page. Check that the title is "Mijn DMC borduurgaren" and the counter shows "0 van 489".
2. Tap three colours. Check that they are ticked and the counter changes.
3. Close Safari completely, open the page again, and check that the three colours are still ticked.
4. Search for "310", "zwart", "black" and "DMC 310". Each search should show DMC 310.
5. Try the filters "In bezit" and "Ontbreekt", one colour family, and each sort order.
6. Tap "Kopieer ontbrekende kleuren" and paste into Notes.
7. Tap "Inventaris exporteren". Check that the share sheet opens and save the file to "Bestanden".
8. Tick one more colour, then import the saved file with "Samenvoegen". The extra colour should stay.
9. Add the page to the home screen. Check the icon and name, open it from the icon, and check that it shows the same three or four colours. If it shows none, Safari and the home-screen app do not share storage on this device: export in Safari and import in the app.
10. In the home-screen app, export again and check where the file ends up.
11. Turn on VoiceOver. Check that each row is read as "DMC <number> <Dutch name> <English name>", with a tick box, and that the buttons have clear names.
12. Turn on flight mode, close the app, open it again from the icon, and note whether it opens.
13. Turn the phone to landscape and check that nothing falls off the screen.
14. Note the iOS version and the result of each step.

## Commit identifiers

The history was rewritten once, before the first push, to set the author. Commit messages written before that still use the old identifiers:

| Old | Current | Commit |
| --- | --- | --- |
| `32f9038` | `e2fd8da` | initial candidate for independent review |
| `9b2edac` | `d1403fc` | protect index.html bytes; correct documentation figures |
| `bd0b83e` | `6d5e2be` | verifier findings V1–V11, V14 |
| `3781895` | `5126b20` | adversarial findings A1–A7, A9, A10 |
| `971570c` | `9a86509` | closure-review regressions R1–R5 |
