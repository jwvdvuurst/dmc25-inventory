#!/usr/bin/env python3
"""Generate the embedded DMC Mouliné Spécial 25 colour catalogue.

Reads the pinned makebead CSV (MIT licence), normalises known name defects,
adds Dutch names and a colour family from reviewed tables, validates the result,
optionally cross-checks it against DMC's official shade-code list, writes
data/catalogue.json, and embeds it into index.html together with fresh CSP hashes.

Usage:
    python -I scripts/generate-catalogue.py SOURCE_CSV [--official-ids FILE]

Standard library only. The script fails instead of guessing: an unknown name
word, base phrase, duplicate identifier, or invalid hex value stops the build.
"""

from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import json
import re
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
INDEX = PROJECT / "index.html"
CATALOGUE_JSON = PROJECT / "data" / "catalogue.json"

SOURCE = {
    "name": "makebead/craft-color-codes data/csv/dmc-floss.csv",
    "url": "https://github.com/makebead/craft-color-codes/blob/85beca536d40b1a6254dc130d7d5923d96db9f7b/data/csv/dmc-floss.csv",
    "commit": "85beca536d40b1a6254dc130d7d5923d96db9f7b",
    "sha256": "66ebd107ace9f373edc185743d2699fc037e46c36428d72c0e8591d695aa0326",
    "licence": "MIT, Copyright (c) 2026 MakeBead",
}
EXPECTED_COUNT = 489

# Source defects corrected word by word. Each is recorded in DATA-SOURCES.md.
WORD_FIXES = {"Darkv": "Dark", "Grn": "Green", "VD": "Very Dark", "Vy": "Very", "medium": "Medium"}

# Whole-name corrections that need evidence beyond a spelling fix. Each entry
# states its evidence; see DATA-SOURCES.md "Source discrepancies".
NAME_OVERRIDES: dict[str, str] = {
    # Intentionally empty. 158 ("Cornflower Blue  Very Dark") probably lost a word,
    # but no retrieved source states the full name, so it is not reconstructed.
}
# Identifier groups allowed to share a name because the source gives them the same
# name and no source supports a correction. The DMC number distinguishes them.
ALLOWED_DUPLICATE_NAMES = [{"158", "791"}]

MODIFIERS = {"Ultra", "Very", "Light", "Dark", "Medium"}
# English trailing modifier -> Dutch prefix.
MODIFIER_NL = {
    "": "",
    "Light": "licht",
    "Dark": "donker",
    "Medium": "midden",
    "Very Light": "zeer licht",
    "Very Dark": "zeer donker",
    "Ultra Very Light": "ultralicht",
    "Ultra Very Dark": "ultradonker",
    "Ultra Light": "extra licht",
    "Ultra Dark": "extra donker",
    "Medium Light": "middellicht",
    "Medium Dark": "middeldonker",
    "Medium Very Light": "midden-zeer licht",
    "Medium Very Dark": "midden-zeer donker",
}

# Base phrase -> (Dutch, compound?, family). "compound" means the Dutch base is a
# simple colour word that joins its modifier: "donker" + "rood" -> "donkerrood".
W, G, R, P, O, Y, GR, B, PU, BR, OT = (
    "white-cream", "grey-black", "red", "pink", "orange", "yellow",
    "green", "blue", "purple", "brown", "other",
)
BASES = {
    "Alizarin": ("alizarinerood", False, R),
    "Antique Blue": ("antiekblauw", False, B),
    "Antique Mauve": ("antiek mauve", False, PU),
    "Antique Violet": ("antiekviolet", False, PU),
    "Apple Blossom": ("appelbloesem", False, P),
    "Apple Green": ("appelgroen", False, GR),
    "Apple Green Pale": ("bleek appelgroen", False, GR),
    "Apricot": ("abrikoos", False, O),
    "Aquamarine": ("aquamarijn", False, GR),
    "Ash Gray": ("asgrijs", False, G),
    "Autumn Gold": ("herfstgoud", False, Y),
    "Avocado Green": ("avocadogroen", False, GR),
    "Avocado Green Black": ("zwart avocadogroen", False, GR),
    "Baby Blue": ("babyblauw", False, B),
    "Baby Blue Pale": ("bleek babyblauw", False, B),
    "Baby Pink": ("babyroze", False, P),
    "Beaver Gray": ("bevergrijs", False, G),
    "Beige Brown": ("beigebruin", False, BR),
    "Beige Gray": ("beigegrijs", False, G),
    "Black": ("zwart", False, G),
    "Black Brown": ("zwartbruin", False, BR),
    "Blue": ("blauw", True, B),
    "Blue Gray": ("blauwgrijs", False, G),
    "Blue Green": ("blauwgroen", False, GR),
    "Blue Violet": ("blauwviolet", False, PU),
    "Blueberry": ("bosbes", False, B),
    "Bright Red": ("helderrood", False, R),
    "Brown": ("bruin", True, BR),
    "Brown Gray": ("bruingrijs", False, G),
    "Burnt Orange": ("gebrand oranje", False, O),
    "Burnt Orange Bright": ("helder gebrand oranje", False, O),
    "Canary Bright": ("helder kanariegeel", False, Y),
    "Canary Deep": ("diep kanariegeel", False, Y),
    "Carnation": ("anjer", False, P),
    "Celadon Green": ("celadongroen", False, GR),
    "Chartreuse": ("chartreuse", False, GR),
    "Chartreuse Bright": ("helder chartreuse", False, GR),
    "Cocoa": ("cacao", False, BR),
    "Coffee Brown": ("koffiebruin", False, BR),
    "Copper": ("koper", False, O),
    "Coral": ("koraal", False, R),
    "Coral Red": ("koraalrood", False, R),
    "Cornflower Blue": ("korenbloemblauw", False, B),
    "Cranberry": ("cranberry", False, P),
    "Cream": ("crème", False, W),
    "Cyclamen Pink": ("cyclamenroze", False, P),
    "Delft Blue": ("delftsblauw", False, B),
    "Delft Blue Pale": ("bleek delftsblauw", False, B),
    "Desert Sand": ("woestijnzand", False, BR),
    "Drab Brown": ("vaalbruin", False, BR),
    "Driftwood": ("drijfhout", False, BR),
    "Dusty Rose": ("oudroze", False, P),
    "Ecru": ("ecru", False, W),
    "Eggplant": ("aubergine", False, PU),
    "Electric Blue": ("elektrisch blauw", False, B),
    "Emerald Green": ("smaragdgroen", False, GR),
    "Fern Green": ("varengroen", False, GR),
    "Forest Green": ("bosgroen", False, GR),
    "Fuschia": ("fuchsia", False, P),
    "Garnet": ("granaatrood", False, R),
    "Geranium": ("geranium", False, P),
    "Geranium Pale": ("bleek geranium", False, P),
    "Golden Brown": ("goudbruin", False, BR),
    "Golden Brown Pale": ("bleek goudbruin", False, BR),
    "Golden Olive": ("goudolijf", False, GR),
    "Golden Yellow": ("goudgeel", False, Y),
    "Grape": ("druif", False, PU),
    "Gray Green": ("grijsgroen", False, GR),
    "Green": ("groen", True, GR),
    "Green Bright": ("heldergroen", False, GR),
    "Green Gray": ("groengrijs", False, GR),
    "Hazelnut Brown": ("hazelnootbruin", False, BR),
    "Hunter Green": ("jagersgroen", False, GR),
    "Jade": ("jade", False, GR),
    "Jade Green": ("jadegroen", False, GR),
    "Kelly Green": ("kellygroen", False, GR),
    "Khaki Green": ("kakigroen", False, GR),
    "Lavender": ("lavendel", False, PU),
    "Lavender Blue": ("lavendelblauw", False, B),
    "Lavender Pale": ("bleek lavendel", False, PU),
    "Lemon": ("citroengeel", False, Y),
    "Mahogany": ("mahonie", False, BR),
    "Mauve": ("mauve", False, PU),
    "Melon": ("meloen", False, R),
    "Mocha Beige": ("mokkabeige", False, BR),
    "Mocha Brown": ("mokkabruin", False, BR),
    "Moss Green": ("mosgroen", False, GR),
    "Mustard": ("mosterd", False, Y),
    "Navy Blue": ("marineblauw", False, B),
    "Nile Green": ("nijlgroen", False, GR),
    "Off White": ("gebroken wit", False, W),
    "Old Gold": ("oudgoud", False, Y),
    "Olive Green": ("olijfgroen", False, GR),
    "Orange Red Bright": ("helder oranjerood", False, O),
    "Orange Spice": ("oranjekruid", False, O),
    "Parrot Green": ("papegaaiengroen", False, GR),
    "Peach": ("perzik", False, O),
    "Peacock Blue": ("pauwblauw", False, B),
    "Pearl Gray": ("parelgrijs", False, G),
    "Pewter": ("tinkleur", False, G),
    "Pewter Gray": ("tingrijs", False, G),
    "Pine Green": ("dennengroen", False, GR),
    "Pink": ("roze", True, P),
    "Pistachio Green": ("pistachegroen", False, GR),
    "Plum": ("pruim", False, PU),
    "Pumpkin": ("pompoen", False, O),
    "Pumpkin Pale": ("bleek pompoen", False, O),
    "Raspberry": ("framboos", False, P),
    "Red": ("rood", True, R),
    "Red Copper": ("roodkoper", False, O),
    "Rose": ("rozenrood", False, P),
    "Rosewood": ("rozenhout", False, BR),
    "Royal Blue": ("koningsblauw", False, B),
    "Salmon": ("zalm", False, P),
    "Sea Green": ("zeegroen", False, GR),
    "Shell Gray": ("schelpgrijs", False, G),
    "Shell Pink": ("schelproze", False, P),
    "Shrimp": ("garnaal", False, O),
    "Sky Blue": ("hemelsblauw", False, B),
    "Snow White": ("sneeuwwit", False, W),
    "Steel Gray": ("staalgrijs", False, G),
    "Straw": ("stro", False, Y),
    "Tan": ("zandbruin", False, BR),
    "Tangerine": ("mandarijn", False, O),
    "Tawny": ("taankleurig", False, O),
    "Teal Green": ("blauwgroen (teal)", False, GR),
    "Tender Green": ("zachtgroen", False, GR),
    "Terra Cotta": ("terracotta", False, O),
    "Tin": ("tin", False, G),
    "Topaz": ("topaas", False, Y),
    "Turquoise": ("turkoois", False, B),
    "Turquoise Bright": ("helder turkoois", False, B),
    "Violet": ("violet", False, PU),
    "Wedgewood": ("wedgwoodblauw", False, B),
    "White": ("wit", False, W),
    "White Lavender": ("witlavendel", False, PU),
    "White Tin": ("tinwit", False, W),
    "White Violet": ("witviolet", False, PU),
    "Winter White": ("winterwit", False, W),
    "Yellow": ("geel", True, Y),
    "Yellow Beige": ("geelbeige", False, BR),
    "Yellow Green": ("geelgroen", False, GR),
    "Yellow Pale": ("bleekgeel", False, Y),
    "Yellow Plum": ("gele pruim", False, Y),
    "Yellow Ultra Pale": ("ultrableek geel", False, Y),
}

HEX = re.compile(r"#[0-9A-F]{6}")
ID = re.compile(r"(?:0[1-9]|[1-9][0-9]{0,3}|B5200|Blanc|Ecru)")


def normalise_name(raw: str) -> tuple[str, list[str]]:
    words: list[str] = []
    for word in raw.split():
        words.extend(WORD_FIXES.get(word, word).split())
    name = " ".join(words)
    notes = [] if name == raw else [f"{raw!r} -> {name!r}"]
    return name, notes


def split_name(name: str) -> tuple[str, str]:
    words = name.split()
    i = len(words)
    while i > 1 and words[i - 1] in MODIFIERS:
        i -= 1
    return " ".join(words[:i]), " ".join(words[i:])


def dutch_name(base: str, modifier: str) -> str:
    if base not in BASES:
        raise SystemExit(f"No Dutch translation for base {base!r}")
    if modifier not in MODIFIER_NL:
        raise SystemExit(f"No Dutch translation for modifier {modifier!r}")
    nl_base, compound, _ = BASES[base]
    prefix = MODIFIER_NL[modifier]
    if not prefix:
        text = nl_base
    elif compound:
        text = prefix + nl_base
    else:
        text = f"{prefix} {nl_base}"
    return text[0].upper() + text[1:]


def sort_key(identifier: str) -> tuple[int, int, str]:
    """Natural order: named whites first (B5200, Blanc, Ecru), then numeric IDs by value."""
    if identifier.isdigit():
        return (1, int(identifier), identifier)
    return (0, ["B5200", "Blanc", "Ecru"].index(identifier), identifier)


def build(csv_path: Path, official_ids: Path | None) -> tuple[list[dict], dict]:
    raw = csv_path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != SOURCE["sha256"]:
        raise SystemExit(f"Source checksum {digest} differs from pinned {SOURCE['sha256']}")
    rows = list(csv.DictReader(raw.decode("utf-8").splitlines()))
    colours: list[dict] = []
    corrections: list[str] = []
    seen: set[str] = set()
    for row in rows:
        identifier = row["code"].strip()
        if not ID.fullmatch(identifier) or identifier in seen:
            raise SystemExit(f"Invalid or duplicate identifier {identifier!r}")
        seen.add(identifier)
        hex_value = row["hex"].strip().upper()
        rgb = "#%02X%02X%02X" % (int(row["r"]), int(row["g"]), int(row["b"]))
        if not HEX.fullmatch(hex_value) or hex_value != rgb:
            raise SystemExit(f"Invalid or inconsistent hex for {identifier}")
        if row["discontinued"].strip() != "false":
            raise SystemExit(f"Unexpected discontinued flag for {identifier}; review evidence first")
        name_en, notes = normalise_name(row["name"])
        if identifier in NAME_OVERRIDES:
            notes = [f"{row['name']!r} -> {NAME_OVERRIDES[identifier]!r} (override)"]
            name_en = NAME_OVERRIDES[identifier]
        corrections += [f"{identifier}: {note}" for note in notes]
        base, modifier = split_name(name_en)
        colours.append({
            "id": identifier,
            "nameEN": name_en,
            "nameNL": dutch_name(base, modifier),
            "hex": hex_value,
            "colourFamily": BASES[base][2],
        })
    colours.sort(key=lambda c: sort_key(c["id"]))
    report = {
        "count": len(colours),
        "corrections": corrections,
        "duplicateDutchNames": unexpected_duplicates(colours, "nameNL"),
        "duplicateEnglishNames": unexpected_duplicates(colours, "nameEN"),
    }
    if official_ids:
        official = {
            {"BLANC": "Blanc", "ECRU": "Ecru"}.get(i.upper(), i)
            for i in json.loads(official_ids.read_text(encoding="utf-8"))
        }
        report["officialIdCount"] = len(official)
        report["missingFromOfficial"] = sorted(seen - official, key=sort_key)
        report["officialNotInCatalogue"] = sorted(official - seen, key=lambda i: (len(i), i))
        if report["missingFromOfficial"]:
            raise SystemExit(f"IDs absent from DMC's list: {report['missingFromOfficial']}")
    if report["duplicateDutchNames"] or report["duplicateEnglishNames"]:
        raise SystemExit(f"Duplicate colour names: {report['duplicateDutchNames']} {report['duplicateEnglishNames']}")
    if len(colours) != EXPECTED_COUNT:
        raise SystemExit(f"Expected {EXPECTED_COUNT} colours, got {len(colours)}; review before changing")
    return colours, report


def unexpected_duplicates(colours: list[dict], field: str) -> list[str]:
    groups: dict[str, set[str]] = {}
    for colour in colours:
        groups.setdefault(colour[field].casefold(), set()).add(colour["id"])
    return sorted(name for name, ids in groups.items() if len(ids) > 1 and ids not in ALLOWED_DUPLICATE_NAMES)


def csp_hash(text: str) -> str:
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode("utf-8")).digest()).decode() + "'"


def embed(catalogue: dict) -> None:
    html = INDEX.read_text(encoding="utf-8")
    payload = json.dumps(catalogue, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    html, count = re.subn(
        r'(<script type="application/json" id="catalogue">).*?(</script>)',
        lambda m: m.group(1) + payload + m.group(2),
        html,
        flags=re.DOTALL,
    )
    if count != 1:
        raise SystemExit("index.html must contain exactly one catalogue script element")
    scripts = re.findall(r"<script>(.*?)</script>", html, flags=re.DOTALL)
    styles = re.findall(r"<style>(.*?)</style>", html, flags=re.DOTALL)
    if len(scripts) != 1 or len(styles) != 1:
        raise SystemExit("index.html must contain exactly one inline <script> and one <style>")
    policy = (
        "default-src 'none'; "
        f"script-src {csp_hash(scripts[0])}; "
        f"style-src {csp_hash(styles[0])}; "
        "img-src data: blob:; base-uri 'none'; form-action 'none'; connect-src 'none'"
    )
    html, count = re.subn(
        r'(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)',
        lambda m: m.group(1) + policy + m.group(2),
        html,
    )
    if count != 1:
        raise SystemExit("index.html must contain exactly one CSP meta element")
    INDEX.write_text(html, encoding="utf-8", newline="\n")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("source_csv", type=Path)
    parser.add_argument("--official-ids", type=Path)
    parser.add_argument("--retrieved", default="2026-12-20")
    args = parser.parse_args()
    colours, report = build(args.source_csv, args.official_ids)
    catalogue = {
        "catalogueVersion": f"{args.retrieved}.{SOURCE['commit'][:7]}",
        "source": {**SOURCE, "retrieved": args.retrieved},
        "colours": colours,
    }
    CATALOGUE_JSON.parent.mkdir(exist_ok=True)
    CATALOGUE_JSON.write_text(json.dumps(catalogue, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    (PROJECT / "data" / "catalogue-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n"
    )
    embed(catalogue)
    print(json.dumps({k: v for k, v in report.items() if k != "corrections"}, ensure_ascii=False))
    print(f"{len(colours)} colours embedded; {len(report['corrections'])} name corrections")
    return 0


if __name__ == "__main__":
    sys.exit(main())
