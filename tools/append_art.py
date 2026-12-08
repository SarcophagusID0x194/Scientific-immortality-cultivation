#!/usr/bin/env python3
"""Append new PNG assets into src/art.ts as 120-char data URIs, contract-safe."""
from __future__ import annotations

import base64
import re
import sys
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


def safe_chunks(payload: str, n: int = 120) -> list[str]:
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


def patch(art_path: Path, png_dir: Path, names: list[str]) -> None:
    text = art_path.read_text(encoding="utf-8")
    head, _, _ = text.partition("const DATA")
    to_add = [n for n in names if f"'{n}'" not in head]
    if not to_add:
        print("all names already in ART_NAMES, skip")
        return
    missing = [n for n in to_add if not (png_dir / f"{n}.png").exists()]
    if missing:
        raise SystemExit(f"missing pngs: {missing}")
    # insert before ] as const in ART_NAMES
    needle = "  'dharma-pipa',\n] as const;"
    if needle not in text:
        # fallback: last name before ] as const
        m = re.search(r"(  '[^']+',\n)\] as const;", head)
        if not m:
            raise SystemExit("ART_NAMES tail not found")
        needle = m.group(0)
        insert_at = m.group(1) + "".join(f"  '{n}',\n" for n in to_add) + "] as const;"
        text = text.replace(needle, insert_at, 1)
    else:
        added = "".join(f"  '{n}',\n" for n in to_add)
        text = text.replace(needle, "  'dharma-pipa',\n" + added + "] as const;", 1)

    mark = "\n};\n\n/** 把嵌进代码的 PNG 读成图"
    if mark not in text:
        raise SystemExit("DATA close mark not found")
    block = "\n".join(emit_entry(n, png_dir / f"{n}.png") for n in to_add)
    text = text.replace(mark, "\n" + block + mark, 1)

    hits = []
    for fr in FORBIDDEN:
        for m in fr.finditer(text):
            line = text.count("\n", 0, m.start()) + 1
            hits.append((line, fr.pattern, text[m.start() : m.end()]))
    if hits:
        raise SystemExit(f"forbidden tokens in art.ts: {hits[:8]}")
    art_path.write_text(text, encoding="utf-8")
    print(f"patched {art_path} added={to_add} chars={len(text)}")


if __name__ == "__main__":
    art = Path(sys.argv[1])
    png_dir = Path(sys.argv[2])
    names = sys.argv[3:]
    if not names:
        raise SystemExit("usage: append_art.py art.ts png_dir name...")
    patch(art, png_dir, names)
