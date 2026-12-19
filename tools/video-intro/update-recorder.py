#!/usr/bin/env python3
"""Copy tools/video-intro/vo-lines.json into site/record/index.html (between /*LINES*/ and /*END*/).
Run after editing the VO lines. Source of truth for wording: the "Fly the Route — Intro Video:
Outline & Storyboard" Claude Doc."""
import json, pathlib, re
root = pathlib.Path(__file__).resolve().parents[2]
lines = json.loads((root / 'tools/video-intro/vo-lines.json').read_text())
for l in lines:
    l.setdefault('live', False)
page = root / 'site/record/index.html'
s = page.read_text()
s, n = re.subn(r'/\*LINES\*/.*?/\*END\*/', lambda m: '/*LINES*/' + json.dumps(lines, ensure_ascii=False) + '/*END*/', s, count=1, flags=re.S)
assert n == 1, 'LINES markers not found'
page.write_text(s)
print(f'{len(lines)} lines written to {page.relative_to(root)}')
