#!/usr/bin/env python3
"""Regenerate preview-only font subsets.

Requires: pip install fonttools brotli
Run from anywhere: python scripts/subset-preview-fonts.py
"""

from pathlib import Path
import json
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
RUNS = ROOT / "src/lib/data/preview/runs"
PREVIEW_SOURCES = [
    "src/PreviewApp.svelte",
    "src/lib/components/preview/PreviewAside.svelte",
    "src/lib/components/preview/PreviewTopBar.svelte",
    "src/lib/components/preview/SampleRail.svelte",
    "src/lib/components/Sentence.svelte",
    "src/lib/components/SentenceMap.svelte",
    "src/lib/components/SentenceNote.svelte",
    "src/lib/components/TranslationToggle.svelte",
    "src/lib/components/LiteralKey.svelte",
    "src/lib/components/ConstructionTrace.svelte",
    "src/lib/components/Examples.svelte",
    "src/lib/components/GrammarNote.svelte",
]
FONTS = [
    (
        "node_modules/@fontsource/shippori-mincho/files/shippori-mincho-japanese-400-normal.woff2",
        "src/assets/shippori-mincho-preview.woff2",
    ),
    (
        "node_modules/@fontsource/vollkorn/files/vollkorn-latin-400-normal.woff2",
        "src/assets/preview-vollkorn-400.woff2",
    ),
    (
        "node_modules/@fontsource/vollkorn/files/vollkorn-latin-400-italic.woff2",
        "src/assets/preview-vollkorn-400-italic.woff2",
    ),
    (
        "node_modules/@fontsource/vollkorn/files/vollkorn-latin-600-normal.woff2",
        "src/assets/preview-vollkorn-600.woff2",
    ),
    (
        "node_modules/@fontsource/ia-writer-quattro/files/ia-writer-quattro-latin-400-normal.woff2",
        "src/assets/preview-quattro-400.woff2",
    ),
    (
        "node_modules/@fontsource/ia-writer-quattro/files/ia-writer-quattro-latin-700-normal.woff2",
        "src/assets/preview-quattro-700.woff2",
    ),
    (
        "node_modules/@fontsource/ia-writer-mono/files/ia-writer-mono-latin-400-normal.woff2",
        "src/assets/preview-mono-400.woff2",
    ),
]


def collect_glyphs() -> str:
    chars: set[str] = set()
    for path in sorted(RUNS.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        stack = [data]
        while stack:
            value = stack.pop()
            if isinstance(value, str):
                chars.update(value)
            elif isinstance(value, dict):
                stack.extend(value.values())
            elif isinstance(value, list):
                stack.extend(value)
    for relative in PREVIEW_SOURCES:
        chars.update((ROOT / relative).read_text(encoding="utf-8"))
    chars.update(chr(code) for code in range(0x3040, 0x3100))
    chars.update("、。・ー〜「」『』（）【】！？：；…─―‐‑–—‘’“”")
    chars.update(chr(code) for code in range(0x21, 0x7F))
    return "".join(sorted(ch for ch in chars if ch >= " " and ch != "\x7f"))


def main() -> None:
    text = collect_glyphs()
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False) as handle:
        handle.write(text)
        text_file = Path(handle.name)
    try:
        for source, output in FONTS:
            source_path = ROOT / source
            output_path = ROOT / output
            if not source_path.exists():
                raise SystemExit(f"Missing source font: {source_path}")
            subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "fontTools.subset",
                    str(source_path),
                    f"--text-file={text_file}",
                    "--flavor=woff2",
                    f"--output-file={output_path}",
                ],
                check=True,
            )
            print(f"{output}: {output_path.stat().st_size} bytes")
    finally:
        text_file.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
