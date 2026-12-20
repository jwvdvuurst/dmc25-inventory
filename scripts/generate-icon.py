#!/usr/bin/env python3
"""Write a 180x180 PNG app icon (three thread skeins) as a base64 data URI.

Standard library only. Usage: python -I scripts/generate-icon.py > icon.txt
"""
import base64
import struct
import zlib

SIZE = 180
BACKGROUND = (246, 241, 234)
SKEINS = [((193, 39, 45), 52), ((47, 92, 158), 90), ((74, 143, 82), 128)]  # colour, centre x


def pixel(x: int, y: int) -> tuple[int, int, int]:
    for colour, cx in SKEINS:
        dx, dy = abs(x - cx), abs(y - 90)
        if dx <= 16 and dy <= 58:
            band = (y // 6) % 2 == 0
            return tuple(max(0, c - 22) for c in colour) if band else colour
        if dx <= 20 and 50 <= dy <= 60:  # paper band
            return (252, 250, 246)
    return BACKGROUND


def png() -> bytes:
    rows = b"".join(
        b"\x00" + b"".join(bytes(pixel(x, y)) for x in range(SIZE)) for y in range(SIZE)
    )

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", SIZE, SIZE, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")


if __name__ == "__main__":
    print("data:image/png;base64," + base64.b64encode(png()).decode())
