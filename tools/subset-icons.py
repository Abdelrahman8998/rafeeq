#!/usr/bin/env python3
"""Regenerate the Font Awesome subset used by the app.

Run after adding or removing an icon:
    python3 tools/subset-icons.py

It scans every .html/.js file for fa-* class names, keeps only the glyphs the app
actually uses, and rewrites:
    assets/fa/css/icons.css
    assets/fa/webfonts/fa-solid-subset.woff2
Requires: pip install fonttools brotli
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
try:
    from fontTools import subset
    from fontTools.ttLib import TTFont
except ImportError:
    sys.exit('pip install fonttools brotli')

NOT_ICONS = {'fa-brands-400', 'fa-regular-400', 'fa-solid-900', 'fa-v4compatibility'}
REGULAR = {'fa-copy', 'fa-calendar-alt'}

used = set()
for dirpath, _, files in os.walk('.'):
    if '/.git' in dirpath or dirpath.startswith('./audio') or dirpath.startswith('./data'):
        continue
    for f in files:
        if not f.endswith(('.html', '.js')):
            continue
        text = open(os.path.join(dirpath, f), encoding='utf-8', errors='ignore').read()
        for m in re.findall(r'fa-[a-z0-9-]+', text):
            if m not in NOT_ICONS:
                used.add(m)

css = open('assets/fa/css/all.min.css', encoding='utf-8').read()
rules = re.findall(r'((?:\.fa-[a-z0-9-]+:before,?)+)\{content:"\\([0-9a-f]{2,5})"\}', css)
by_name = {}
for sels, code in rules:
    for n in re.findall(r'\.(fa-[a-z0-9-]+):before', sels):
        by_name.setdefault(n, []).append(code)

solid = sorted(used - REGULAR)
# include the regular-weight names in the solid subset too, so `fas fa-copy` never breaks
codes = {int(c, 16) for n in (set(solid) | REGULAR) for c in by_name.get(n, [])}
font = TTFont('assets/fa/webfonts/fa-solid-900.woff2')
have = sorted(c for c in codes if c in font.getBestCmap())
opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = ['*']; opts.drop_tables += ['DSIG']
ss = subset.Subsetter(options=opts); ss.populate(unicodes=have); ss.subset(font)
font.flavor = 'woff2'
font.save('assets/fa/webfonts/fa-solid-subset.woff2')

def rule_text(names):
    out, seen = [], set()
    for n in names:
        for c in by_name.get(n, []):
            if (n, c) in seen:
                continue
            seen.add((n, c))
            out.append('.%s:before{content:"\\%s"}' % (n, c))
    return out

base = (
 ':host,:root{--fa-style-family-classic:"Font Awesome 6 Free";--fa-font-solid:normal 900 1em/1 "Font Awesome 6 Free";'
 '--fa-font-regular:normal 400 1em/1 "Font Awesome 6 Free"}\n'
 '@font-face{font-family:"Font Awesome 6 Free";font-style:normal;font-weight:900;font-display:block;'
 'src:url("../webfonts/fa-solid-subset.woff2") format("woff2")}\n'
 '@font-face{font-family:"Font Awesome 6 Free";font-style:normal;font-weight:400;font-display:block;'
 'src:url("../webfonts/fa-regular-400.woff2") format("woff2")}\n'
 '.fa{font-family:var(--fa-style-family,"Font Awesome 6 Free");font-weight:var(--fa-style,900)}\n'
 '.fa,.fa-classic,.fa-solid,.fas,.fa-regular,.far{-moz-osx-font-smoothing:grayscale;-webkit-font-smoothing:antialiased;'
 'display:var(--fa-display,inline-block);font-style:normal;font-variant:normal;line-height:1;text-rendering:auto}\n'
 '.fa-classic,.fa-solid,.fas,.fa-regular,.far{font-family:"Font Awesome 6 Free"}\n'
 '.fa-solid,.fas{font-weight:900}\n'
 '.fa-regular,.far{font-weight:400}\n'
 '.fa-sr-only,.fa-sr-only-focusable:not(:focus){position:absolute;width:1px;height:1px;padding:0;margin:-1px;'
 'overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border-width:0}\n'
)
header = ('/* Font Awesome Free 6.4.0 subset: only the glyphs this app uses.\n'
          '   Regenerate with tools/subset-icons.py after adding an icon. */\n')
open('assets/fa/css/icons.css', 'w', encoding='utf-8').write(
    header + base + '\n'.join(rule_text(sorted(used)) + rule_text(sorted(REGULAR))) + '\n')
print('icons:', len(used), 'solid glyphs:', len(have),
      'icons.css', os.path.getsize('assets/fa/css/icons.css'),
      'font', os.path.getsize('assets/fa/webfonts/fa-solid-subset.woff2'))
