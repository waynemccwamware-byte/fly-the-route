"""Cut-2 deliverables: captions (.srt + .en_US.srt for Facebook) timed to each take's own pauses, the YouTube description with
chapters, and two thumbnails. Run after build2.py all."""
import subprocess, re, json, pathlib
from PIL import Image, ImageDraw, ImageFilter
import build2 as b
from build import font, AMBER, INK, length
fin = b.V / 'final'; fin.mkdir(exist_ok=True)
starts, t = {}, 0.0
for n in b.ORDER: starts[n] = t; t += length(b.W / f'{n}.mp4')
LINES = {x['name']: x['text'] for x in json.load(open(b.V / 'vo-lines.json'))}
LINES['b10t'] = LINES['b10'].split('lat-long. ', 1)[1]
def phrases(take):   # speech runs between pauses of 0.3 s or more
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(b.V / f'vo/{take}.wav'), '-af', 'silencedetect=n=-38dB:d=0.3', '-f', 'null', '-'], capture_output=True, text=True).stderr
    ss = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', e)]; se = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', e)]
    d = length(b.V / f'vo/{take}.wav'); runs, s0 = [], 0.0
    for a, z in zip(ss, se + [d]):
        if a > s0 + 0.05: runs.append((s0, a))
        s0 = z
    if s0 < d - 0.1: runs.append((s0, d))
    return runs
def ts(x): h, r = divmod(x, 3600); m, s = divmod(r, 60); return f'{int(h):02d}:{int(m):02d}:{s:06.3f}'.replace('.', ',')
subs = []
for s in b.S:
    for take, at in s['vo']:
        text = LINES[take].replace('...', '…'); parts = [p for p in re.split(r'(?<=[.!?:…])\s+', text) if p]
        runs = phrases(take); a0, a1 = runs[0][0], runs[-1][1]
        # place sentence boundaries at the pause nearest to each sentence's letter share, so captions change in a pause
        tot = sum(len(p) for p in parts); cut, edges = 0, [a0]
        for p in parts[:-1]:
            cut += len(p); want = a0 + (a1 - a0) * cut / tot
            gaps = [(r1[1] + r2[0]) / 2 for r1, r2 in zip(runs, runs[1:])]
            edges.append(min(gaps, key=lambda g: abs(g - want)) if gaps else want)
        edges.append(a1)
        base = starts[s['name']] + at
        for p, x0, x1 in zip(parts, edges, edges[1:]):
            if x1 > x0: subs.append((base + x0, base + x1, p))
subs.sort()
srt = ''.join(f'{i + 1}\n{ts(a)} --> {ts(max(a + 0.8, z))}\n{x}\n\n' for i, (a, z, x) in enumerate(subs))
(fin / 'fly-the-route-intro.srt').write_text(srt); (fin / 'fly-the-route-intro.en_US.srt').write_text(srt)
def mmss(x): return f'{int(x // 60)}:{int(x % 60):02d}'
ch = [(0, 'Pre-fly Oxnard to Catalina through the LA SFRA'), (starts['s05'], 'Why pre-fly in 3-D'), (starts['s09'], 'Enter your route'),
      (starts['s12'], 'Map and vertical profile'), (starts['s15'], 'Fly it'), (starts['s16'], 'Gotcha: two Class Ds on the climb-out'),
      (starts['s20'], 'Gotcha: the 5,000 ft shelf'), (starts['s23'], 'Coastal Route: Van Nuys, and the re-fly'), (starts['s25'], 'Trona Gap'),
      (starts['s26'], 'Hudson River'), (starts['s27'], 'Limits'), (starts['s28'], 'Catalina, for real'), (starts['s29'] + 15.0, 'Next up: Pre-Fly the Approach')]
desc = f"""Pre-fly your VFR route through 3-D airspace. Fly the Route is a free GeezerGeek Pilot web app: enter a route the way you'd file it (or paste it from ForeFlight), see it against the FAA's Class B, C and D airspace and the Prohibited and Restricted areas on a map, in a vertical profile and in 3-D, then fly it, to catch the gotchas and plan around them before you climb into the airplane.

Open GeezerGeek Pilot Apps and pick Fly the Route:
https://geezer-geek-pilot-control-panel.netlify.app/

Chapters
{chr(10).join(f'{mmss(t)} {n}' for t, n in ch)}

Advisory only: for planning on the ground, not for navigation. TFRs and airspace hours aren't shown; get a full briefing. Airspace from the FAA; chart: FAA Los Angeles Terminal Area Chart; imagery Esri World Imagery. Sample routes are built with intentional gotchas.

Music: "Acoustic Guitar 1" by Audionautix is licensed under a Creative Commons Attribution 4.0 license. https://creativecommons.org/licenses/by/4.0/
"""
(fin / 'youtube-description.txt').write_text(desc)
# thumbnails 1280x720: a gotcha frame from the app recordings (scene only: left of the inset panel, between banner and profile), title + one line
def thumb(src, tsec, line, out, box):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(tsec), '-i', str(src), '-frames:v', '1', '/tmp/th.png'], check=True)
    im = Image.open('/tmp/th.png').convert('RGB').crop(box).resize((1280, 720), Image.LANCZOS)
    ov = Image.new('RGBA', (1280, 720), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    d.rectangle((0, 478, 1280, 720), fill=(6, 9, 14, 205)); d.text((48, 494), 'Fly the Route', font=font('Bold', 104), fill=INK + (255,))
    d.text((52, 630), line, font=font('SemiBold', 50), fill=AMBER + (255,))
    Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB').save(out, quality=92)
thumb(b.APP['SFRA'], 165.0, 'Oops: into the 5,000 ft shelf', fin / 'thumb-shelf.jpg', (84, 150, 1396, 888))
thumb(b.APP['SFRA'], 33.0, 'Pre-fly the gotchas, in 3-D', fin / 'thumb-class-d.jpg', (90, 120, 1402, 858))
thumb(b.APP['HUD'], 88.0, 'Threading the Hudson, in 3-D', fin / 'thumb-hudson.jpg', (60, 110, 1300, 808))
print(len(subs), 'captions;', mmss(t))
