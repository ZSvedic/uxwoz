#!/bin/bash
# Mockup's font, made from Playpen Sans (OFL): src/scripts/make-font.sh writes the four files in packages/web/themes/.
# Run by hand, only to change the font; it needs uvx and the network. What it does to the font, picked by Zel in XWZ076:
#   letters at 90 % of their size, set in the file (units per em) so every browser shows the same: small letters as
#   tall as Comic Neue's, the font before; bold is weight 600, not 700; the spare letter shapes (calt) are dropped, 5/6 of the size.
# -ext holds the letters beyond Western Europe (č š ž đ ł ğ ő …); mockup.css loads it only for a mock that has one.
set -euo pipefail
out="$(cd "$(dirname "$0")/../packages/web/themes" && pwd)"
from="https://raw.githubusercontent.com/google/fonts/ebbb3280531811fef797aa5faea6cbf811d1f7a4/ofl/playpensans"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
curl -fsS -o "$tmp/font.ttf" "$from/PlaypenSans%5Bwght%5D.ttf"
curl -fsS -o "$out/LICENSE-playpen-sans.txt" "$from/OFL.txt"
uvx --from 'fonttools[woff]==4.60.1' python -I - "$tmp/font.ttf" "$out" <<'PY'
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
src, out = sys.argv[1:]
SETS = {'': 'U+0-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2215',
        '-ext': 'U+100-130,U+132-151,U+154-17F,U+218-21B,U+300-30C,U+326-328,U+1E9E'}
for name, weight in (('400', 400), ('700', 600)):
    for end, chars in SETS.items():
        font = instantiateVariableFont(TTFont(src), {'wght': weight})
        options = subset.Options(layout_features=['kern', 'mark', 'ccmp', 'locl'], hinting=False, notdef_outline=True,
                                 name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14])  # 13 and 14: the licence
        cut = subset.Subsetter(options)
        cut.populate(unicodes=subset.parse_unicodes(chars))
        cut.subset(font)
        font['head'].unitsPerEm = round(font['head'].unitsPerEm / .9)
        font.flavor = 'woff2'
        font.save(f'{out}/playpen-sans-{name}{end}.woff2')
PY
ls -l "$out"/playpen-sans-*.woff2
