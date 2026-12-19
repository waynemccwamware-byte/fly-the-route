"""Fly the Route intro video: segments from the screen recordings and the Catalina footage, cards drawn with PIL,
VO placed per segment, Audionautix "Acoustic Guitar 1" bed, -16 LUFS; captions and YouTube description.
python3 build.py [names...]   (no names: all segments, then join + mix). Sources live in /mnt/user-data/uploads."""
import subprocess, pathlib, json, re, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
V = pathlib.Path(__file__).resolve().parent
U = pathlib.Path('/mnt/user-data/uploads'); F = U / 'catalina-yt-clip/film'
W = pathlib.Path('/home/claude/vid/cut'); W.mkdir(parents=True, exist_ok=True); G = W / 'gfx'; G.mkdir(exist_ok=True)
SRC = {'R': '/home/claude/vid/rec.mp4', 'P': F / 'pg_491.mp4', 'P9': F / 'pg_971.mp4', 'T2': F / 'take2_zoom.mp4',
       'LAND': F / 'real_land.mp4', 'RAMP': F / 'real_ramp.mp4', 'C182': F / 'real_c182.mp4', 'SCAPE': U / 'catalina-landscape.MOV'}
LAX = U / '8453258e-image.jpg'; QR = pathlib.Path('/home/claude/waynemccwamware-byte/tracking-piston-ga-accidents/tools/video-intro/qr-cp.png')
MUSIC = pathlib.Path('/home/claude/claude-foreflight-primer/tools/music/audionautix-acoustic-guitar-1.mp3')
DUR = json.load(open(V / 'vo/durations.json')); LINES = {x['name']: x['text'] for x in json.load(open(V / 'vo-lines.json'))}
FONT = '/usr/share/fonts/opentype/inter/Inter-{}.otf'
AMBER, INK, PANEL = (245, 180, 60), (238, 242, 246), (14, 19, 26)
def run(*a): subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], check=True)
def length(f): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)], capture_output=True, text=True).stdout)
def font(w, s): return ImageFont.truetype(FONT.format(w), s)

# ---------- cards (1920×1080 RGBA) ----------
def card(name, draw_fn):
    p = G / f'{name}.png'; im = Image.new('RGBA', (1920, 1080), (0, 0, 0, 0)); draw_fn(im, ImageDraw.Draw(im)); im.save(p); return p
def panel(d, box, border=AMBER, a=228, r=22):
    d.rounded_rectangle(box, r, fill=PANEL + (a,), outline=border + (255,), width=4)
def ctext(d, y, s, f, fill=INK, x=960): w = d.textlength(s, font=f); d.text((x - w / 2, y), s, font=f, fill=fill)
def wrap(d, s, f, maxw):
    out, line = [], ''
    for w_ in s.split():
        t = (line + ' ' + w_).strip()
        if d.textlength(t, font=f) > maxw and line: out.append(line); line = w_
        else: line = t
    return out + [line]
def g_title(im, d):
    d.rectangle((0, 0, 1920, 1080), fill=(6, 9, 14, 120))
    ctext(d, 360, 'Fly the Route', font('Bold', 132)); ctext(d, 520, 'thru 3D Airspace', font('SemiBold', 64), AMBER)
    d.line((760, 620, 1160, 620), fill=AMBER + (255,), width=3); ctext(d, 650, 'Pre-fly your route through 3-D airspace', font('Medium', 42))
    ctext(d, 980, 'GeezerGeek Pilot', font('SemiBold', 30), (200, 208, 218))
def g_lines(n):
    def f(im, d):
        L = ['See the airspace in 3-D', 'Catch the gotchas', 'Plan to avoid a violation']
        for i, s in enumerate(L[:n]):
            y = 300 + i * 150; panel(d, (560, y, 1360, y + 110), a=215); ctext(d, y + 26, s, font('SemiBold', 50))
    return f
def g_plan_q(im, d):
    panel(d, (610, 410, 1310, 600)); ctext(d, 448, "What's the plan?", font('Bold', 86), AMBER)
def g_plan(title, body, call=None):
    def f(im, d):
        d.rectangle((0, 0, 1920, 1080), fill=(6, 9, 14, 110))
        fb = font('Medium', 44); lines = wrap(d, body, fb, 1160); h = 150 + 62 * len(lines) + (210 if call else 0)
        y0 = 540 - h // 2; panel(d, (330, y0, 1590, y0 + h))
        d.text((390, y0 + 40), title, font=font('Bold', 52), fill=AMBER)
        for i, s in enumerate(lines): d.text((390, y0 + 120 + 62 * i), s, font=fb, fill=INK)
        if call:
            yc = y0 + 140 + 62 * len(lines); d.rounded_rectangle((390, yc, 1530, yc + 160), 14, fill=(30, 38, 50, 255))
            d.text((420, yc + 18), 'On the radio:', font=font('SemiBold', 30), fill=(170, 182, 196))
            for i, s in enumerate(wrap(d, call, font('Medium', 38), 1080)): d.text((420, yc + 60 + 46 * i), s, font=font('Medium', 38), fill=INK)
    return f
def g_qr(im, d):
    q = Image.open(QR).convert('RGBA').resize((220, 220)); panel(d, (1640, 790, 1890, 1060), a=235, r=16); im.alpha_composite(q, (1655, 805))
    ctext(d, 1030, 'link below', font('SemiBold', 22), AMBER, x=1765)
def g_next(im, d):
    panel(d, (60, 900, 760, 1020), a=225); d.text((95, 922), 'Next up', font=font('SemiBold', 30), fill=AMBER); d.text((95, 960), 'Pre-Fly the Approach', font=font('Bold', 40), fill=INK)
def g_end(im, d):
    d.rectangle((0, 0, 1920, 1080), fill=(6, 9, 14, 150))
    ctext(d, 170, 'Fly the Route', font('Bold', 96)); ctext(d, 290, 'Free, on GeezerGeek Pilot Apps', font('Medium', 44))
    q = Image.open(QR).convert('RGBA').resize((360, 360)); d.rounded_rectangle((770, 380, 1150, 760), 20, fill=(255, 255, 255, 255)); im.alpha_composite(q, (780, 390))
    ctext(d, 800, 'geezer-geek-pilot-control-panel.netlify.app', font('SemiBold', 40), AMBER)
    ctext(d, 990, 'Music: "Acoustic Guitar 1" by Audionautix (CC BY 4.0)  ·  Advisory only: plan on the ground', font('Regular', 24), (190, 198, 208))
CARDS = {'title': g_title, 'l1': g_lines(1), 'l2': g_lines(2), 'l3': g_lines(3), 'q': g_plan_q,
         'plan1': g_plan('The plan', 'Get above both Class Ds before leaving the Oxnard Class D.', 'Oxnard Tower, N123AB, request a box climb to 3,500 over the airport.'),
         'plan2': g_plan('The plan', 'Delay the climb until clear of the 5,000 ft shelf.'),
         'plan3': g_plan('The plan', 'Swing a little farther north of Van Nuys and start down later. Edit the route, pre-fly it again.'),
         'qr': g_qr, 'next': g_next, 'end': g_end}

# ---------- segments ----------
# part: (src, t0, t1, hold_after) | ('IMG', path, dur) ; ov: (card, t_in, t_out) ; vo: (take, at) ; fx: 'blur' (background dim/blur)
S = []
def seg(name, parts, vo=(), ov=(), fi=0, fo=0, fx=None): S.append(dict(name=name, parts=parts, vo=list(vo), ov=list(ov), fi=fi, fo=fo, fx=fx))
seg('s01', [('R', 66.0, 72.0, 0)], fi=1.0)
seg('s02', [('R', 79.5, 89.6, 0)], vo=[('b02', 0.2)])
seg('s03', [('R', 108.5, 116.5, 0)], vo=[('b03', 0.3)], fo=0.6)
seg('s04', [('R', 125.0, 130.0, 0)], ov=[('title', 0.4, 99)], fi=0.6, fo=0.5, fx='blur')
seg('s05', [('P', 2.0, 14.2, 0)], vo=[('b05', 0.3)], fi=0.4)
seg('s06', [('P', 44.6, 47.0, 0), ('P', 50.5, 63.6, 0)], vo=[('b06', 0.3)])
seg('s07', [('R', 92.0, 106.2, 0)], vo=[('b07', 0.4)], ov=[('l1', 1.2, 4.6), ('l2', 4.6, 8.4), ('l3', 8.4, 99)], fx='dim')
seg('s08', [('P9', 21.3, 29.4, 0.9)], vo=[('b08', 0.3)], ov=[('qr', 3.5, 99)])
seg('s09', [('T2', 11.5, 31.6, 9.0), ('T2', 31.6, 44.3, 1.6)], vo=[('b09', 0.5), ('b10', 9.6), ('b11', 29.6)])
seg('s12', [('R', 494.0, 502.2, 0)], vo=[('b12', 0.3)])
seg('s13', [('P', 14.5, 25.0, 0)], vo=[('b13', 0.3)])
seg('s14', [('P9', 9.5, 15.9, 0)], vo=[('b14', 0.2)])
seg('s15', [('R', 143.4, 145.6, 0), ('R', 148.0, 157.6, 0)], vo=[('b15', 0.3)])
seg('s16', [('R', 196.0, 217.6, 2.4)], vo=[('b16', 0.3), ('b17', 11.4)], ov=[('q', 19.4, 99)])
seg('s18', [('R', 217.5, 217.6, 19.4)], vo=[('b18', 0.4), ('b18r', 8.0)], ov=[('plan1', 0.0, 99)], fx='blur')
seg('s19', [('R', 231.0, 237.0, 0)], fi=0.4)
seg('s20', [('R', 274.0, 290.0, 0.5)], vo=[('b20', 0.3)], ov=[('q', 13.6, 99)])
seg('s21', [('R', 289.9, 290.0, 5.4)], vo=[('b21', 0.3)], ov=[('plan2', 0.0, 99)], fx='blur')
seg('s22', [('R', 301.0, 306.8, 0)], vo=[('b22', 0.3)])
seg('s23', [('IMG', LAX, 3.2), ('R', 687.0, 705.5, 2.6)], vo=[('b23', 0.3)], ov=[('q', 21.6, 99)], fi=0.4)
seg('s24', [('R', 705.4, 705.5, 3.0), ('T2', 50.5, 57.8, 0), ('R', 735.0, 740.0, 0)], vo=[('b24', 0.3)], ov=[('plan3', 0.0, 3.0)])
seg('s25', [('R', 779.0, 783.5, 0), ('R', 866.0, 878.0, 0)], vo=[('b25', 0.3)], fi=0.4)
seg('s26', [('R', 944.0, 958.0, 0)], vo=[('b26', 0.3)], fi=0.4)
seg('s27', [('P', 66.0, 75.4, 3.0)], vo=[('b27', 0.3)], fi=0.3)
seg('s28', [('R', 418.0, 431.0, 0)], fi=0.4, fo=0.6)
seg('s29', [('LAND', 12.0, 19.8, 0), ('LAND', 26.0, 32.0, 0), ('C182', 25.0, 28.6, 0), ('C182', 37.0, 39.9, 0)], vo=[('b28a', 11.6)], fi=0.6)
seg('s30', [('RAMP', 7.0, 10.2, 0), ('RAMP', 12.0, 14.6, 0)], vo=[('b28b', 0.2)])
seg('s31', [('P9', 33.8, 43.0, 0), ('SCAPE', 0.0, 2.6, 0)], vo=[('b28c', 0.3)], ov=[('next', 0.3, 9.2)])
seg('s32', [('SCAPE', 2.6, 11.6, 0)], ov=[('end', 0.6, 99)], fx='blur', fo=1.5)

BARS = 'drawbox=x=0:y=0:w=1920:h=34:color=black:t=fill,drawbox=x=0:y=1046:w=1920:h=34:color=black:t=fill,drawbox=x=0:y=0:w=4:h=1080:color=black:t=fill,drawbox=x=1916:y=0:w=4:h=1080:color=black:t=fill'
def render(s):
    ins, fl, labs, k = [], [], [], 0
    for p in s['parts']:
        if p[0] == 'IMG':
            ins += ['-loop', '1', '-framerate', '30', '-t', str(p[2]), '-i', str(p[1])]
            fl.append(f'[{k}:v]scale=2400:-2,zoompan=z=\'1+0.06*on/{int(p[2]*30)}\':x=\'iw/2-(iw/zoom/2)\':y=\'ih/2-(ih/zoom/2)\':d=1:s=1920x1080:fps=30,setsar=1,format=yuv420p[p{k}]')
        else:
            src, t0, t1, hold = p; ins += ['-ss', f'{t0:.3f}', '-t', f'{t1 - t0:.3f}', '-i', str(SRC[src])]
            f = f'[{k}:v]fps=30,scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1'
            if src == 'R': f += ',' + BARS
            if hold: f += f',tpad=stop_mode=clone:stop_duration={hold}'
            fl.append(f + f',format=yuv420p,setpts=PTS-STARTPTS[p{k}]')
        labs.append(f'[p{k}]'); k += 1
    fl.append(f"{''.join(labs)}concat=n={len(labs)}:v=1:a=0[v0]"); cur = 'v0'
    if s['fx'] == 'blur': fl.append(f'[{cur}]gblur=sigma=14,eq=brightness=-0.06[vb]'); cur = 'vb'
    if s['fx'] == 'dim': fl.append(f'[{cur}]eq=brightness=-0.10:saturation=0.85[vb]'); cur = 'vb'
    tot = sum((p[2] if p[0] == 'IMG' else p[2] - p[1] + p[3]) for p in s['parts'])
    for i, (c, a, b) in enumerate(s['ov']):
        png = card(c, CARDS[c]); ins += ['-loop', '1', '-framerate', '30', '-t', f'{tot:.3f}', '-i', str(png)]
        fade = f'fade=t=in:st={a}:d=0.35:alpha=1' + (f',fade=t=out:st={b - 0.3}:d=0.3:alpha=1' if b < tot else '')
        fl.append(f'[{k}:v]format=rgba,{fade}[o{i}]'); fl.append(f'[{cur}][o{i}]overlay=0:0:format=auto[c{i}]'); cur = f'c{i}'; k += 1
    fx = []
    if s['fi']: fx.append(f'fade=t=in:st=0:d={s["fi"]}')
    if s['fo']: fx.append(f'fade=t=out:st={tot - s["fo"]:.3f}:d={s["fo"]}')
    fl.append(f'[{cur}]' + (','.join(fx) + ',' if fx else '') + 'format=yuv420p[out]')
    tmp = W / f'.{s["name"]}.tmp.mp4'
    run(*ins, '-filter_complex', ';'.join(fl), '-map', '[out]', '-t', f'{tot:.3f}', '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', str(tmp))
    tmp.rename(W / f'{s["name"]}.mp4'); return tot

if __name__ == '__main__':
    want = set(sys.argv[1:])
    for s in S:
        if want and s['name'] not in want: continue
        print(s['name'], round(render(s), 2), flush=True)
