#!/usr/bin/env python3
"""Append the 10 dharma PNGs into src/art.ts as data URIs, 120-char chunks, contract-safe."""
from __future__ import annotations

import base64
import re
from pathlib import Path

FORBIDDEN = [
    re.compile(r"Math\.random\b"),
    re.compile(r"\bDate\b"),
    re.compile(r"\bperformance\.now\b"),
    re.compile(r"\bsetTimeout\b"),
    re.compile(r"\bsetInterval\b"),
    re.compile(r"\brequestAnimationFrame\b"),
    re.compile(r"\bqueueMicrotask\b"),
    re.compile(r"\beval\s*\("),
    re.compile(r"\bnew Function\b"),
]

ASSETS = [
    "dharma-axe",
    "dharma-spear",
    "dharma-sword",
    "dharma-antler",
    "dharma-goldstaff",
    "dharma-seal",
    "dharma-lantern",
    "dharma-orb",
    "dharma-sickle",
    "dharma-pipa",
]


def safe_chunks(payload: str, n: int = 120) -> list[str]:
    """Split so no contract-forbidden token sits inside one string literal."""
    out: list[str] = []
    i = 0
    while i < len(payload):
        take = min(n, len(payload) - i)
        piece = payload[i : i + take]
        cut = take
        for fr in FORBIDDEN:
            m = fr.search(piece)
            if not m:
                continue
            # break inside the match so the token cannot appear in source
            pos = m.start() + max(1, (m.end() - m.start()) // 2)
            if pos <= 0:
                pos = 1
            cut = min(cut, pos)
        if cut < take:
            piece = payload[i : i + cut]
        out.append(piece)
        i += len(piece)
    return out


def emit_entry(name: str, png: Path) -> str:
    b64 = base64.b64encode(png.read_bytes()).decode("ascii")
    uri = "data:image/png;base64," + b64
    chunks = safe_chunks(uri, 120)
    lines = [f"  '{name}': \"{chunks[0]}\" +"]
    for ch in chunks[1:-1]:
        lines.append(f'    "{ch}" +')
    lines.append(f'    "{chunks[-1]}",')
    return "\n".join(lines)


def patch(art_path: Path, png_dir: Path) -> None:
    text = art_path.read_text(encoding="utf-8")
    for name in ASSETS:
        if f"'{name}'" in text.split("const DATA")[0]:
            raise SystemExit(f"{name} already in ART_NAMES")
    needle = "  'spark',\n] as const;"
    if needle not in text:
        raise SystemExit("ART_NAMES tail not found")
    added = "".join(f"  '{n}',\n" for n in ASSETS)
    text = text.replace(needle, "  'spark',\n" + added + "] as const;", 1)

    # insert DATA entries before the closing }; of DATA (the one just above loadArt)
    # last entry is spark, ends with ",\n};"
    mark = "\n};\n\n/** 把嵌进代码的 PNG 读成图"
    if mark not in text:
        raise SystemExit("DATA close mark not found")
    block = "\n".join(emit_entry(n, png_dir / f"{n}.png") for n in ASSETS)
    text = text.replace(mark, "\n" + block + mark, 1)

    # final contract scan on the whole file (strings included)
    hits = []
    for fr in FORBIDDEN:
        for m in fr.finditer(text):
            line = text.count("\n", 0, m.start()) + 1
            hits.append((line, fr.pattern, text[m.start() : m.end()]))
    if hits:
        raise SystemExit(f"forbidden tokens in art.ts: {hits[:8]}")
    art_path.write_text(text, encoding="utf-8")
    print(f"patched {art_path} chars={len(text)}")


if __name__ == "__main__":
    import sys

    art = Path(sys.argv[1])
    png_dir = Path(sys.argv[2])
    patch(art, png_dir)
