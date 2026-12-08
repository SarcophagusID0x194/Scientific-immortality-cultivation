#!/usr/bin/env python3
"""Corner-sample + edge flood fill to drop rice-paper background. Better than rembg for ink bleed."""
from __future__ import annotations

import sys
from collections import deque
from pathlib import Path

from PIL import Image


def paper_color(im: Image.Image) -> tuple[int, int, int]:
    w, h = im.size
    px = im.load()
    pts = [
        (2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3),
        (w // 2, 2), (w // 2, h - 3), (2, h // 2), (w - 3, h // 2),
        (8, 8), (w - 9, 8), (8, h - 9), (w - 9, h - 9),
    ]
    samples: list[tuple[int, int, int]] = []
    for x, y in pts:
        r, g, b, a = px[x, y]
        if a > 0 and (r + g + b) / 3 > 155:
            samples.append((r, g, b))
    if not samples:
        return (236, 226, 206)
    n = len(samples)
    return (sum(c[0] for c in samples) // n, sum(c[1] for c in samples) // n, sum(c[2] for c in samples) // n)


def is_paper(c: tuple[int, int, int, int], paper: tuple[int, int, int], tol: float) -> bool:
    r, g, b, a = c
    if a == 0:
        return True
    dr, dg, db = r - paper[0], g - paper[1], b - paper[2]
    dist = (dr * dr + dg * dg + db * db) ** 0.5
    lum = (r + g + b) / 3.0
    chroma = max(r, g, b) - min(r, g, b)
    if dist <= tol:
        return True
    if lum >= 200 and chroma < 42 and dist <= tol * 1.8:
        return True
    if lum >= 225 and chroma < 28:
        return True
    return False


def unpaper(src: Path, dst: Path, tol: float = 42.0) -> None:
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    px = im.load()
    paper = paper_color(im)
    seen = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, 1, 2, h - 1, h - 2, h - 3):
            q.append((x, y))
    for y in range(h):
        for x in (0, 1, 2, w - 1, w - 2, w - 3):
            q.append((x, y))
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h:
            continue
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        if not is_paper(px[x, y], paper, tol):
            continue
        px[x, y] = (0, 0, 0, 0)
        q.append((x + 1, y))
        q.append((x - 1, y))
        q.append((x, y + 1))
        q.append((x, y - 1))
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst)
    # leftover opaque ratio
    pix = list(im.getdata())
    opaque = sum(1 for p in pix if p[3] > 8)
    print(f"unpaper {src.name} -> {dst} paper={paper} opaque={opaque}/{w*h} ({100*opaque/(w*h):.1f}%)")


def main() -> None:
    src_dir = Path(sys.argv[1])
    dst_dir = Path(sys.argv[2])
    names = sys.argv[3:] or [p.stem for p in src_dir.glob("*.png")]
    for name in names:
        src = src_dir / f"{name}.png"
        if not src.exists():
            src = src_dir / name
        if not src.exists():
            raise SystemExit(f"missing {src}")
        unpaper(src, dst_dir / (Path(name).stem + ".png"))


if __name__ == "__main__":
    main()
