# Mijn DMC borduurgaren

A small, private, mobile-first web app to keep track of which DMC Mouliné Spécial 25 embroidery floss colours you own. The interface is in Dutch and designed for iPhone Safari.

Everything ships in one file, [`index.html`](index.html): HTML, CSS, JavaScript, the app icon, and the catalogue of 489 colours. It has no backend, no accounts, no analytics, and makes no network requests.

## Features

- Collection overview: owned, missing, percentage complete, progress bar.
- One-tap ownership toggle per colour, saved immediately on the device.
- Search by number, partial number, Dutch or English name (case- and accent-insensitive; exact numbers first).
- Filters: all, owned, missing; by colour family.
- Sorting: number ascending or descending (natural order), Dutch name, English name, colour family.
- Shopping list: copy the missing colours in the current view.
- Backup: export to JSON (iOS share sheet or download), import with validation, preview, and *merge* or *replace*; reset with confirmation.
- Light and dark mode, safe-area aware, 44 px touch targets, VoiceOver labels.

## Run locally

Any static server works. For example:

```sh
python -m http.server 8000
```

Open <http://localhost:8000/>. Opening `index.html` directly from disk also works in desktop browsers, but use HTTP for anything resembling real use: storage is tied to the address.

## Host with a static HTTPS server

Upload only `index.html`. The address must stay the same over time, because the inventory is stored per website address.

### GitHub Pages

1. Create a repository and upload `index.html` to the root of `main`.
2. Settings → Pages → *Deploy from a branch* → `main` / `(root)` → Save.
3. The site appears at `https://<user>.github.io/<repository>/`.

Step-by-step instructions in Dutch, including the iPhone part: [docs/INSTALLATIE.md](docs/INSTALLATIE.md).

## Add to the iPhone home screen

In Safari: **Share** → **Zet op beginscherm** → **Voeg toe**. Then use only the home-screen icon; it has its own storage, separate from Safari. See [docs/IOS-USER-GUIDE.md](docs/IOS-USER-GUIDE.md) (Dutch, for the end user).

## Known limitations

- Data lives only in this browser on this device, for this website address. iOS can remove website data; export backups regularly.
- Offline: works without a network once open. Relaunching after the app was closed may need the network; see [ARCHITECTURE.md](docs/ARCHITECTURE.md#offline-behaviour) for the optional PWA extension.
- Swatches are approximate digital colours; sources disagree on colour values.
- Dutch colour names are this project's translations; retailers may use other names.
- Not yet tested on a physical iPhone or in real Safari; see [VALIDATION.md](docs/VALIDATION.md).
- Requires a current browser (iOS 15 or later).

## Update the colour catalogue

1. Download the source CSV at a pinned commit and check what changed upstream.
2. Update `SOURCE` (URL, commit, SHA-256) in `scripts/generate-catalogue.py` and review any new names, translations, or families.
3. Run `python -I scripts/generate-catalogue.py <csv> --official-ids data/dmc-official-ids.json`. It regenerates `data/catalogue.json`, embeds it into `index.html`, and recomputes the Content Security Policy hashes.
4. Run the tests (below). Existing inventories are kept: owned colours that disappear from the catalogue stay stored but are not counted.

Run the generator after **any** change to the inline script or style as well, otherwise the CSP blocks the changed code. For the same reason `index.html` must be deployed byte for byte: `.gitattributes` stops Git from converting its line endings.

## Tests

```sh
python -I -m unittest discover -s tests -p "test_*.py"     # data and static checks
cd tests && npm install --ignore-scripts && npm test        # Chromium and WebKit (Playwright core 1.57.0)
```

The browser tests need Playwright's Chromium 1200 and WebKit 2227 builds installed locally. They are development tools only; the app does not depend on them.

## Project layout

```text
index.html               the application (deploy this file only)
data/                    generated catalogue, generation report, DMC's official code list
scripts/                 catalogue and icon generators (Python standard library)
tests/                   data, static, and browser tests
docs/                    architecture, validation, installation and user guides
DATA-SOURCES.md          provenance, licences, discrepancies, translation method
```

## Licence

Code: MIT, see [LICENSE](LICENSE). Colour data derived from makebead/craft-color-codes (MIT). DMC and Mouliné Spécial are trademarks of DMC; this project is not affiliated with DMC.
