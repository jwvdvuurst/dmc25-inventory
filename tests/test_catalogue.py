#!/usr/bin/env python3
"""Data and static checks for the embedded catalogue and index.html.

Run from the project root: python -I -m unittest discover -s tests -p "test_*.py"
"""

from __future__ import annotations

import base64
import hashlib
import json
import re
import unittest
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
HTML = (PROJECT / "index.html").read_text(encoding="utf-8")
CATALOGUE = json.loads((PROJECT / "data" / "catalogue.json").read_text(encoding="utf-8"))
COLOURS = CATALOGUE["colours"]
IDS = [c["id"] for c in COLOURS]
OFFICIAL = json.loads((PROJECT / "data" / "dmc-official-ids.json").read_text(encoding="utf-8"))
FAMILIES = {"white-cream", "grey-black", "red", "pink", "orange", "yellow", "green", "blue", "purple", "brown", "other"}
VARIEGATED = {"48", "51", "52", "53", "57", "67", "69", "90", "92", "93", "94", "99", "105", "106", "107", "111", "115", "121", "125"}


def embedded() -> dict:
    match = re.search(r'<script type="application/json" id="catalogue">(.*?)</script>', HTML, re.S)
    return json.loads(match.group(1))


def csp_hash(text: str) -> str:
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode("utf-8")).digest()).decode() + "'"


class CatalogueTests(unittest.TestCase):
    def test_count(self) -> None:
        self.assertEqual(len(COLOURS), 489)

    def test_unique_ids_and_names(self) -> None:
        self.assertEqual(len(set(IDS)), len(IDS))
        # 158 and 791 share their source name; no source supports a correction (DATA-SOURCES.md).
        for field in ("nameNL", "nameEN"):
            groups = {}
            for c in COLOURS:
                groups.setdefault(c[field].casefold(), set()).add(c["id"])
            self.assertEqual([ids for ids in groups.values() if len(ids) > 1], [{"158", "791"}], field)

    def test_leading_zero_range_01_to_35(self) -> None:
        expected = [f"{n:02d}" for n in range(1, 36)]
        for identifier in expected:
            self.assertIn(identifier, IDS)
        self.assertNotIn("1", IDS)
        self.assertTrue(all(isinstance(i, str) for i in IDS))

    def test_named_whites_present(self) -> None:
        for identifier in ("Blanc", "B5200", "Ecru"):
            self.assertIn(identifier, IDS)

    def test_names_complete(self) -> None:
        for colour in COLOURS:
            self.assertTrue(colour["nameEN"].strip(), colour["id"])
            self.assertTrue(colour["nameNL"].strip(), colour["id"])
            self.assertEqual(colour["nameEN"], " ".join(colour["nameEN"].split()), colour["id"])
            self.assertNotRegex(colour["nameEN"], r"\b(?:Grn|Vy|VD|Darkv)\b", colour["id"])

    def test_hex_valid(self) -> None:
        for colour in COLOURS:
            self.assertRegex(colour["hex"], r"^#[0-9A-F]{6}$", colour["id"])

    def test_families_valid(self) -> None:
        for colour in COLOURS:
            self.assertIn(colour["colourFamily"], FAMILIES, colour["id"])

    def test_every_id_is_an_official_dmc_shade(self) -> None:
        official = {{"BLANC": "Blanc", "ECRU": "Ecru"}.get(i.upper(), i) for i in OFFICIAL}
        self.assertEqual(set(IDS) - official, set())
        self.assertEqual(official - set(IDS), VARIEGATED)

    def test_specialty_lines_excluded(self) -> None:
        self.assertFalse(VARIEGATED & set(IDS))
        for identifier in IDS:
            self.assertFalse(re.fullmatch(r"(?:E|C|S|L)\d+|4\d{3}|5\d{3}", identifier), identifier)

    def test_natural_order(self) -> None:
        self.assertEqual(IDS[:5], ["B5200", "Blanc", "Ecru", "01", "02"])
        numbers = [int(i) for i in IDS[3:]]
        self.assertEqual(numbers, sorted(numbers))

    def test_provenance_recorded(self) -> None:
        source = CATALOGUE["source"]
        self.assertEqual(source["commit"], "85beca536d40b1a6254dc130d7d5923d96db9f7b")
        self.assertIn("MIT", source["licence"])
        self.assertTrue(source["retrieved"])


class EmbeddingAndStaticTests(unittest.TestCase):
    def test_embedded_catalogue_matches_data_file(self) -> None:
        self.assertEqual(embedded(), CATALOGUE)

    def test_csp_hashes_match_inline_code(self) -> None:
        policy = re.search(r'http-equiv="Content-Security-Policy" content="([^"]*)"', HTML).group(1)
        scripts = re.findall(r"<script>(.*?)</script>", HTML, re.S)
        styles = re.findall(r"<style>(.*?)</style>", HTML, re.S)
        self.assertEqual(len(scripts), 1)
        self.assertEqual(len(styles), 1)
        self.assertIn(f"script-src {csp_hash(scripts[0])};", policy)
        self.assertIn(f"style-src {csp_hash(styles[0])};", policy)
        self.assertIn("default-src 'none'", policy)
        self.assertIn("connect-src 'none'", policy)
        self.assertNotIn("unsafe", policy)

    def test_no_remote_resources(self) -> None:
        for match in re.finditer(r'(?:src|href)="([^"]+)"', HTML):
            self.assertTrue(match.group(1).startswith(("#", "data:")), match.group(1))
        self.assertNotRegex(HTML, r"@import|url\(\s*['\"]?https?:")

    def test_no_dynamic_code_or_html_injection(self) -> None:
        script = re.findall(r"<script>(.*?)</script>", HTML, re.S)[0]
        for pattern in (r"\beval\s*\(", r"new\s+Function", r"\.innerHTML", r"\.outerHTML",
                        r"insertAdjacentHTML", r"document\.write", r"setTimeout\(\s*['\"]",
                        r"\bfetch\s*\(", r"XMLHttpRequest", r"sendBeacon", r"WebSocket"):
            self.assertNotRegex(script, pattern)

    def test_no_inline_style_attributes_or_handlers(self) -> None:
        self.assertNotRegex(HTML, r"\sstyle=\"")
        self.assertNotRegex(HTML, r"\son[a-z]+=\"")

    def test_line_endings_are_lf(self) -> None:
        # CRLF conversion would change the inline code bytes and break the CSP hashes.
        self.assertNotIn(b"\r\n", (PROJECT / "index.html").read_bytes())

    def test_single_file_deliverable(self) -> None:
        self.assertLess(len(HTML.encode("utf-8")), 400_000)
        self.assertIn('<html lang="nl">', HTML)
        self.assertIn("<title>Mijn DMC borduurgaren</title>", HTML)


if __name__ == "__main__":
    unittest.main()
