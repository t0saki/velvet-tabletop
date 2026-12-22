#!/usr/bin/env python3
"""Rebuild src/client/fonts/velvet-display.woff2, the serif used for titles.

Subsets Noto Serif CJK SC Bold (SIL Open Font License 1.1) to the characters that appear in the
source, so titles look right offline without shipping a 25 MB font. A character that is missing
falls back to the system serif, so run this again after changing titles.

    pip install fonttools brotli
    python3 scripts/build-display-font.py /usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc
"""
import pathlib
import subprocess
import sys

root = pathlib.Path(__file__).resolve().parent.parent
chars = {chr(c) for c in range(0x20, 0x7F)} | set("·—–…’‘“”、。，！？：；（）《》「」¥×")
for path in (root / "src").rglob("*.ts*"):
    if path.name == "hanzi.ts":  # a conversion table, never shown
        continue
    chars |= {c for c in path.read_text("utf-8") if "\u4e00" <= c <= "\u9fff"}

out = root / "src/client/fonts/velvet-display.woff2"
subprocess.run(
    [
        sys.executable, "-m", "fontTools.subset", sys.argv[1],
        "--font-number=2",  # SC face inside the collection
        "--text=" + "".join(sorted(chars)),
        "--flavor=woff2", "--layout-features=kern,pwid", "--no-hinting", "--desubroutinize",
        f"--output-file={out}",
    ],
    check=True,
)
print(f"{len(chars)} characters, {out.stat().st_size // 1024} KB")
