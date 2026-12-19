"""Fly the Route intro, cut 2: flights come from the app's own "Record a video" files (Auto-Spot, engine sound),
page shots from the earlier screen recordings, the FAA LA Terminal Area Chart for "on the chart".
Push-ins zoom the 3-D scene only; the app's banner, readout/inset panel and profile strip are put back unzoomed.
python3 build2.py [test|all] [segment names...]"""
import subprocess, pathlib, json, re, sys, wave, hashlib
import numpy as np, cv2
from PIL import Image
import build as B
from build import card, panel, ctext, font, AMBER, INK, run, length, DUR, V, U, F, MUSIC
W = pathlib.Path('/home/claude/vid/cut2'); W.mkdir(parents=True, exist_ok=True); G = W / 'gfx'; G.mkdir(exist_ok=True); B.G = G
APP = {'SFRA': U / 'Fly_the_Route_KOXR_to_KAVX_19-Dec-2026.mp4', 'CST': U / 'Fly_the_Route_KFUL_to_KWHP_19-Dec-2026.mp4',
       'CSTX': U / 'Fly_the_Route_KFUL_to_KWHP_19-Dec-2026-route-change.mp4', 'TRONA': U / 'Fly_the_Route_KWJF_to_L09_19-Dec-2026.mp4',
       'HUD': U / 'Fly_the_Route_KEWR_to_KHPN_19-Dec-2026.mp4'}
SRC = dict(B.SRC, **APP, CHO=pathlib.Path('/home/claude/vid/cut/chart_open.mp4'), CHB=pathlib.Path('/home/claude/vid/cut/chart_b05.mp4'),
           CPR=F / 'cp_ftr.mp4', CPA=F / 'cp_fta.mp4')

def g_title(im, d):
    d.rectangle((0, 0, 1920, 1080), fill=(6, 9, 14, 120))
    ctext(d, 390, 'Fly the Route', font('Bold', 132)); ctext(d, 550, 'thru 3D Airspace', font('SemiBold', 64), AMBER)
    ctext(d, 980, 'GeezerGeek Pilot', font('SemiBold', 30), (200, 208, 218))
def tag(text, sub=None, x=60, y=700):
    def f(im, d):
        fb, fs = font('Bold', 46), font('Medium', 32); w = max(d.textlength(text, font=fb), d.textlength(sub or '', font=fs)) + 60
        panel(d, (x, y, x + w, y + (130 if sub else 84)), a=225, r=16); d.text((x + 30, y + 14), text, font=fb, fill=AMBER)
        if sub: d.text((x + 30, y + 76), sub, font=fs, fill=INK)
    return f
def g_plan_q(im, d):
    f = font('Bold', 86); s = "What's the plan?"; l, t, r, b = d.textbbox((0, 0), s, font=f); w, h = r - l, b - t
    padx, pady = 60, 44; x0, y0 = 960 - w / 2 - padx, 520 - h / 2 - pady
    panel(d, (x0, y0, 960 + w / 2 + padx, 520 + h / 2 + pady)); d.text((960 - w / 2 - l, 520 - h / 2 - t), s, font=f, fill=AMBER)
def ring(box):
    def f(im, d): d.rounded_rectangle(box, 14, outline=AMBER + (255,), width=6)
    return f
QRP = B.QR
def g_link(im, d):
    from PIL import Image as I
    panel(d, (330, 830, 1590, 1040), a=235, r=18)
    d.text((370, 852), "Free · GeezerGeek Pilot Apps", font=font('SemiBold', 34), fill=INK)
    d.text((370, 912), 'geezer-geek-pilot-control-panel', font=font('Bold', 44), fill=AMBER); d.text((370, 970), '.netlify.app', font=font('Bold', 44), fill=AMBER)
    q = I.open(QRP).convert('RGBA').resize((180, 180)); d.rounded_rectangle((1385, 842, 1575, 1030), 10, fill=(255, 255, 255, 255)); im.alpha_composite(q, (1390, 847))
def ellipses(E):
    def f(im, d):
        for cx, cy, rx, ry in E: d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=AMBER + (255,), width=6)
    return f
def g_twoharb(im, d):
    f = font('Medium', 40); L = ['In real life, fly to Two Harbors,', 'then the 45 entry to right traffic runway 22']
    w = max(d.textlength(x, font=f) for x in L); panel(d, (50, 770, 50 + w + 60, 900), a=220, r=16)
    for i, x in enumerate(L): d.text((80, 786 + 52 * i), x, font=f, fill=INK)
def g_nextframe(im, d):
    d.rounded_rectangle(PANBOX, 20, outline=AMBER + (255,), width=8)
CARDS = dict(B.CARDS, title=g_title, q=g_plan_q, link=g_link, cyan=ellipses([(304, 531, 120, 34), (1123, 531, 50, 30), (1351, 531, 44, 30)]),
             twoharb=g_twoharb, nextframe=g_nextframe,
             dev1=tag('Computer'), dev2=tag('Computer · Tablet'), dev3=tag('Computer · Tablet · Phone'),
             f085=tag('VPLSR/F085', 'climb to 8,500 starts at VPLSR', x=560, y=640),
             chips=ring((105, 14, 905, 80)), marks=ring((150, 505, 1880, 560)), banner=ring((24, 108, 1903, 237)), sfra=tag('LA SFRA', 'over LAX at 3,500'))

CP4K = F / 'cp_1003.0.jpg'; PW = 1700; PCY = 1012
def cpan(t_hold=1.0, t_move=3.0, dur=12.0):
    out = G / f'cpan_{t_hold}_{t_move}_{dur}.mp4'
    if out.exists(): return out
    im = cv2.imread(str(CP4K)); x0, x1 = 1227, 2617; tmp = G / '.cpan.tmp.mp4'
    enc = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '1920x1080', '-r', '30', '-i', '-',
                            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', str(tmp)], stdin=subprocess.PIPE)
    for n in range(int(dur * 30)):
        cx = x0 + (x1 - x0) * ease((n / 30 - t_hold) / t_move); s_ = 1920 / PW
        M = np.float32([[s_, 0, 960 - cx * s_], [0, s_, 540 - PCY * s_]]); enc.stdin.write(cv2.warpAffine(im, M, (1920, 1080), flags=cv2.INTER_AREA).tobytes())
    enc.stdin.close(); assert enc.wait() == 0; tmp.rename(out); return out
s_ = 1920 / PW; PANBOX = tuple(int(v) for v in (960 + (1938 - 2617) * s_ - 8, 540 + (664 - PCY) * s_ - 8, 960 + (3296 - 2617) * s_ + 8, 540 + (1360 - PCY) * s_ + 8))
SRC_PAN = None

# ---------- push-in: zoom the scene, keep the app's own overlays unzoomed ----------
def ui_rects(f, z=1.0, cy=520):
    """The app's overlays: orange advisory bar, white airspace banner, readout/inset panel (bg exactly ~BGR 13,9,6), profile strip + credit."""
    R = [(0, 0, 1920, 44), (0, 850, 1920, 1080)]
    pb = (f[:, :, 0] < 20) & (f[:, :, 1] < 15) & (f[:, :, 2] < 12)
    cols = np.where(pb[80:650, 1200:1915].mean(axis=0) > 0.45)[0]; px = 1915
    if len(cols):
        px = 1200 + cols.min(); rows = np.where(pb[50:850, px:1905].mean(axis=1) > 0.3)[0]
        y1 = 50 + rows.max() + 10; R.append((px - 8, 44, 1920, int(max(y1, z * (y1 - cy) + cy + 4))))   # also cover where the zoomed panel lands
    band = f[46:102, :px - 8]; wh = np.where((band.min(axis=2) > 225).sum(axis=0) > 2)[0]
    if len(wh): R.append((max(0, wh.min() - 12), 40, min(1920, wh.max() + 12), 106))
    return R
def ease(f): f = min(1, max(0, f)); return f * f * (3 - 2 * f)
def zoom_at(keys, t):
    if t <= keys[0][0]: return keys[0][1]
    for (a, za), (b, zb) in zip(keys, keys[1:]):
        if t <= b: return za + (zb - za) * ease((t - a) / (b - a))
    return keys[-1][1]
def pushin(src, t0, t1, hold, keys, c=(960, 520), ui=True):
    h = hashlib.md5(repr((str(src), t0, t1, hold, keys, c, ui, 4)).encode()).hexdigest()[:10]; out = G / f'pz_{h}.mp4'
    if out.exists(): return out
    dec = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-ss', f'{t0:.3f}', '-t', f'{t1 - t0:.3f}', '-i', str(src), '-vf', 'fps=30,scale=1920:1080',
                            '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
    tmp = G / f'.pz_{h}.tmp.mp4'
    enc = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '1920x1080', '-r', '30', '-i', '-',
                            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', str(tmp)], stdin=subprocess.PIPE)
    n, last, N = 0, None, int(round((t1 - t0 + hold) * 30))
    while n < N:
        buf = dec.stdout.read(1920 * 1080 * 3)
        if len(buf) == 1920 * 1080 * 3: last = np.frombuffer(buf, np.uint8).reshape(1080, 1920, 3)
        z = zoom_at(keys, n / 30)
        M = np.float32([[z, 0, c[0] * (1 - z)], [0, z, c[1] * (1 - z)]]); o = cv2.warpAffine(last, M, (1920, 1080), flags=cv2.INTER_LINEAR)
        if ui and z > 1.001:
            for x0, y0, x1, y1 in ui_rects(last, z, c[1]): o[y0:y1, x0:x1] = last[y0:y1, x0:x1]
        enc.stdin.write(o.tobytes()); n += 1
    dec.kill(); enc.stdin.close(); assert enc.wait() == 0; tmp.rename(out); return out

# ---------- segments ----------
# part: dict(src, t0, t1, hold=0, zoom=[(t,z)...], crop='w:h:x:y', eng=None|(src, t0))  — eng: engine sound to lay under this part
S = []
def P(src, t0, t1, hold=0, **k): return dict(src=src, t0=t0, t1=t1, hold=hold, **k)
def seg(name, parts, vo=(), ov=(), fi=0, fo=0, fx=None, eng=True, eng_db=0): S.append(dict(name=name, parts=parts, vo=list(vo), ov=list(ov), fi=fi, fo=fo, fx=fx, eng=eng, eng_db=eng_db))
DLG = '1100:619:500:110'; R3 = '1700:956:110:110'   # rec.mp4: Fly dialog close-up; 3-D views clear of the top-centre smudge
seg('s01', [P('SFRA', 0.0, 4.5)], fi=1.0)
seg('s02', [P('SFRA', 4.5, 6.8), P('SFRA', 56.0, 57.6), P('SFRA', 116.0, 119.3), P('CHO', 0, 3.4, eng=('SFRA', 119.3))], vo=[('b02', 0.2)], ov=[('sfra', 4.0, 7.2)])
seg('s03', [P('SFRA', 33.6, 36.6, zoom=[(0.2, 1.0), (2.8, 1.35)]), P('SFRA', 164.0, 168.3, zoom=[(0.0, 1.05), (3.6, 1.35)])], vo=[('b03', 0.3)], fo=0.6)
seg('s04', [P('SFRA', 60.0, 65.0, crop='1316:740:40:108')], ov=[('title', 0.4, 99)]   # scene only: clear of the banner, inset panel and profile strip
, fi=0.6, fo=0.5, fx='blur')
seg('s05', [P('CHB', 0, 12.3, eng=None)], vo=[('b05', 0.3)], eng=False)
# slow push from the overview to KOXR upper left / KAVX lower right (zoom 1.42 about a point chosen so the final view is centred on the route)
seg('s06', [P('P', 57.8, 63.0, 2.2, zoom=[(0.0, 1.0), (7.4, 1.42)], c=(1568, 591), ui=False), P('SFRA', 74.0, 82.0)], vo=[('b06', 0.3)],
    ov=[('dev3', 10.5, 99)])
seg('s07', [P('HUD', 38.0, 52.0)], vo=[('b07', 0.3)], ov=[('l1', 0.3, 3.0), ('l2', 3.0, 4.8), ('l3', 4.8, 99)], fx='dim')
seg('s08', [P('CPR', 1.0, 8.9, 1.1)], vo=[('b08', 0.3)], ov=[('link', 1.4, 99)], eng=False)
seg('s09', [P('T2', 17.6, 19.2), P('T2', 24.0, 32.0, 8.8, zoom=[(5.4, 1.0), (8.6, 1.55)], c=(650, 502), ui=False)],
    vo=[('b09', 0.3), ('b10t', 6.8)], ov=[('f085', 9.8, 18.2)], eng=False)
seg('s11', [P('T2', 33.8, 38.6, eng=None), P('CST', 2.0, 6.4), P('CST', 50.0, 51.5), P('CST', 178.0, 181.5)], vo=[('b11', 0.2)])
seg('s12', [P('R', 492.8, 500.6, crop='1380:776:300:80')], vo=[('b12', 0.3)], ov=[('chips', 3.6, 7.6)], eng=False)
# new b13: "...it's marked in cyan along the timeline" (~5.0-8.2 s) -> circles held on the still profile, then the list
seg('s13', [P('P', 15.0, 21.6, 2.0), P('P', 22.0, 24.8)], vo=[('b13', 0.3)], ov=[('cyan', 4.8, 8.5)], eng=False)
# engine runs unbroken under the dialog and all three views (the app's own takeoff-roll sound, laid continuously)
seg('s15', [P('R', 145.3, 147.6, crop=DLG, eng=('SFRA', 0.0)), P('R', 149.6, 152.0, crop=R3, eng=('SFRA', 2.3)), P('R', 154.0, 156.0, crop=R3, eng=('SFRA', 4.7)),
            P('R', 159.3, 163.0, crop=R3, eng=('SFRA', 6.7))], vo=[('b15', 0.3)])
# one continuous forward flight: b16 over Camarillo (in, red) with Point Mugu ahead (yellow); "Camarillo's" lands while still in it,
# "and then Point Mugu's" just as Mugu turns red (src 32); one smooth push-in from "Oops", held through the freeze
seg('s16', [P('SFRA', 15.8, 35.4, 2.0, zoom=[(11.3, 1.0), (13.6, 1.35)])], vo=[('b16', 0.3), ('b17', 11.4)], ov=[('q', 19.2, 99)])
seg('s18', [P('SFRA', 35.4, 35.44, 19.56, zoom=[(0, 1.35)], eng=('SFRA', 35.4))], vo=[('b18', 0.4), ('b18r', 8.0)], ov=[('plan1', 0.0, 99)], fx='blur', eng_db=-6)
seg('s19', [P('SFRA', 86.0, 92.0)], fi=0.4)
seg('s20', [P('SFRA', 128.0, 132.5), P('SFRA', 138.0, 141.0), P('SFRA', 159.6, 165.5, 2.0, zoom=[(0.5, 1.0), (3.5, 1.35)])], vo=[('b20', 0.3)], ov=[('q', 13.8, 99)])
seg('s21', [P('SFRA', 165.5, 165.54, 5.36, zoom=[(0, 1.35)], eng=('SFRA', 165.5))], vo=[('b21', 0.3)], ov=[('plan2', 0.0, 99)], fx='blur', eng_db=-6)
seg('s22', [P('SFRA', 172.0, 177.8)], vo=[('b22', 0.3)], fo=0.5)
seg('s23', [P('IMG', 0, 4.6, img=B.LAX, eng=('CST', 61.4)), P('CST', 66.0, 68.4), P('CST', 84.0, 86.5), P('CST', 120.0, 122.5), P('CST', 135.5, 139.5),
            P('CST', 146.4, 151.3, 2.4, zoom=[(0.5, 1.0), (2.5, 1.35)])], vo=[('b23', 0.3)], ov=[('q', 22.0, 99)], fi=0.5)
seg('s24a', [P('CST', 151.3, 151.34, 5.26, zoom=[(0, 1.35)], eng=('CST', 151.3))], vo=[('b24', 0.3)], ov=[('plan3', 0.0, 99)], fx='blur', eng_db=-6)
seg('s24b', [P('T2', 55.3, 57.8, eng=('CST', 156.6)), P('CSTX', 114.5, 121.5)], fo=0.5)
seg('s25', [P('TRONA', 60.0, 63.0), P('TRONA', 112.0, 116.0), P('TRONA', 133.0, 141.5, zoom=[(0.3, 1.0), (3.0, 1.3)])], vo=[('b25', 0.3)], fi=0.5, fo=0.5)
seg('s26', [P('HUD', 14.0, 17.0), P('HUD', 33.0, 36.5), P('HUD', 66.0, 68.4), P('HUD', 86.0, 90.8, zoom=[(0.3, 1.0), (3.0, 1.3)])], vo=[('b26', 0.3)], fi=0.5, fo=0.5)
seg('s26b', [P('CPR', 1.5, 4.0)], fi=0.5, eng=False)   # breather before the last chapter
seg('s27', [P('P', 67.0, 76.0, 3.4)], vo=[('b27', 0.3)], ov=[('banner', 4.3, 99)], fi=0.3, eng=False)
seg('s28', [P('SFRA', 235.0, 238.2), P('SFRA', 240.4, 243.6, xf=0.6), P('SFRA', 246.4, 251.0, xf=0.6)], ov=[('twoharb', 0.6, 99)], fi=0.4, fo=0.6)
# real Catalina: landing, N211WP among the palms, Brian, the hangar, the hills; then a slow dissolve into the Control Panel pan to Fly the Approach
seg('s29', [P('LAND', 18.0, 19.8), P('LAND', 26.0, 30.0, xf=0.5), P('RAMP', 7.0, 10.2, xf=0.5), P('RAMP', 12.0, 13.6, xf=0.5), P('RAMP', 15.0, 16.9, xf=0.5),
            P('SCAPE', 0.0, 8.0, xf=0.6), P('PAN', 0, 12.0, xf=1.5)],
    vo=[('b28a', 1.3), ('b28b', 10.0), ('b28c', 16.4 + 1.5)], ov=[('nextframe', 16.4 + 4.3, 99)], fi=0.6, eng=False)
seg('s32', [P('SCAPE', 6.0, 13.4)], ov=[('end', 0.6, 99)], fx='blur', fo=1.5, eng=False)
ORDER = ['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's11', 's12', 's13', 's15', 's16', 's18', 's19', 's20', 's21', 's22', 's23', 's24a', 's24b',
         's25', 's26', 's26b', 's27', 's28', 's29', 's32']
S.sort(key=lambda x: ORDER.index(x['name']))
TEST = ['s01', 's02', 's03', 's04', 's15', 's16', 's18']

def plen(p): return p['t1'] - p['t0'] + p['hold']
def seglen(s): return sum(plen(p) - p.get('xf', 0) for p in s['parts'])
def render(s):
    ins, fl, labs = [], [], []
    for k, p in enumerate(s['parts']):
        src, t0, t1, hold = SRC.get(p['src']), p['t0'], p['t1'], p['hold']
        if p['src'] == 'IMG':
            ins += ['-loop', '1', '-framerate', '30', '-t', f"{plen(p):.3f}", '-i', str(p['img'])]
            fl.append(f"[{k}:v]scale=2400:-2,zoompan=z='1+0.06*on/{int(plen(p)*30)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=30,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[p{k}]"); labs.append(f'[p{k}]'); continue
        if p['src'] == 'PAN': src = cpan()
        if 'zoom' in p: src, t0, t1, hold = pushin(src, t0, t1, hold, p['zoom'], p.get('c', (960, 520)), p.get('ui', True)), 0, plen(p), 0
        ins += ['-ss', f'{t0:.3f}', '-t', f'{t1 - t0:.3f}', '-i', str(src)]
        f = f'[{k}:v]fps=30' + (f',crop={p["crop"]}' if 'crop' in p else '') + ',scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,setsar=1'
        if hold: f += f',tpad=stop_mode=clone:stop_duration={hold}'
        fl.append(f + f',trim=duration={plen(p):.3f},format=yuv420p,setpts=PTS-STARTPTS[p{k}]'); labs.append(f'[p{k}]')
    k = len(s['parts']); cur, L = 'p0', plen(s['parts'][0])
    for j, p in enumerate(s['parts'][1:], 1):
        xf = p.get('xf', 0)
        if xf: fl.append(f'[{cur}][p{j}]xfade=transition=fade:duration={xf}:offset={L - xf:.3f}[j{j}]')
        else: fl.append(f'[{cur}][p{j}]concat=n=2:v=1:a=0[j{j}]')
        cur, L = f'j{j}', L + plen(p) - xf
    if s['fx'] == 'blur': fl.append(f'[{cur}]gblur=sigma=14,eq=brightness=-0.06[vb]'); cur = 'vb'
    tot = seglen(s)
    for i, (c, a, b) in enumerate(s['ov']):
        png = card(c, CARDS[c]); ins += ['-loop', '1', '-framerate', '30', '-t', f'{tot:.3f}', '-i', str(png)]
        fade = f'fade=t=in:st={a}:d=0.35:alpha=1' + (f',fade=t=out:st={b - 0.3}:d=0.3:alpha=1' if b < tot else '')
        fl.append(f'[{k}:v]format=rgba,{fade}[o{i}]'); fl.append(f'[{cur}][o{i}]overlay=0:0:format=auto[c{i}]'); cur = f'c{i}'; k += 1
    fx = ([f'fade=t=in:st=0:d={s["fi"]}'] if s['fi'] else []) + ([f'fade=t=out:st={tot - s["fo"]:.3f}:d={s["fo"]}'] if s['fo'] else [])
    fl.append(f'[{cur}]' + (','.join(fx) + ',' if fx else '') + 'format=yuv420p[out]')
    tmp = W / f'.{s["name"]}.tmp.mp4'
    run(*ins, '-filter_complex', ';'.join(fl), '-map', '[out]', '-t', f'{tot:.3f}', '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', str(tmp))
    tmp.rename(W / f'{s["name"]}.mp4'); return tot

# ---------- sound: VO, the app's engine (ducked under VO), music bed ----------
SR = 48000
def pcm(f, t0=None, dur=None):
    a = ['ffmpeg', '-nostdin', '-loglevel', 'error'] + (['-ss', f'{t0:.3f}', '-t', f'{dur:.3f}'] if t0 is not None else []) + ['-i', str(f), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']
    return np.frombuffer(subprocess.run(a, capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
def lufs(x):
    p = W / '.l.wav'
    with wave.open(str(p), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(p), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1])
def duck(tt, spans, hi, lo, pre=0.5, post=0.6):
    g = np.full(len(tt), hi)
    for s0, s1 in spans: k = np.clip(np.minimum(tt - (s0 - pre), (s1 + post) - tt) / pre, 0, 1); g = np.minimum(g, hi - (hi - lo) * k)
    return g
def mix(names, out):
    segs = [s for s in S if s['name'] in names]; starts, t = {}, 0.0
    for s in segs: starts[s['name']] = t; t += length(W / f"{s['name']}.mp4")
    TOTAL = t; (W / 'list.txt').write_text(''.join(f"file '{W / (s['name'] + '.mp4')}'\n" for s in segs))
    run('-f', 'concat', '-safe', '0', '-i', str(W / 'list.txt'), '-c', 'copy', str(W / 'video.mp4'))
    N = int(TOTAL * SR) + SR; vo = np.zeros((N, 2), np.float32); eng = np.zeros((N, 2), np.float32); spans, cues = [], []
    for s in segs:
        for take, at in s['vo']:
            v = pcm(V / f'vo/{take}.wav'); a = starts[s['name']] + at; i = int(a * SR); vo[i:i + len(v)] += v; spans.append((a, a + len(v) / SR)); cues.append((take, a))
        if not s['eng']: continue
        a = starts[s['name']]
        for p in s['parts']:
            e = p['eng'] if 'eng' in p else ((p['src'], p['t0']) if p['src'] in APP else None)
            if e:
                x = pcm(APP[e[0]], e[1], plen(p)) * 10 ** (s.get('eng_db', 0) / 20); r = int(0.03 * SR); ramp = np.linspace(0, 1, r)[:, None]; x[:r] *= ramp; x[-r:] *= ramp[::-1]
                i = int((a - p.get('xf', 0)) * SR); eng[i:i + len(x)] += x
            a += plen(p) - p.get('xf', 0)
    tt = np.arange(N) / SR; e_l = -31.0
    eng *= (10 ** ((duck(tt, spans, -29.0, -39.0) - e_l) / 20))[:, None]   # priority: VO, then music, engine as background
    m = pcm(MUSIC); m_l = lufs(m[:SR * 60]); bed = np.zeros_like(vo)
    def lay(t0, t1, off, hi=-27.0, lo=-36.0):
        a, b = int(t0 * SR), min(N, int(t1 * SR)); sg = m[int(off * SR): int(off * SR) + (b - a)].copy(); x = tt[a:a + len(sg)]
        g = 10 ** ((duck(x, spans, hi, lo) - m_l) / 20) * np.clip((x - t0) / 1.5, 0, 1) * np.clip((t1 - x) / 2.0, 0, 1); bed[a:a + len(sg)] += sg * g[:, None]
    X = 4 * SR; fade = np.linspace(0, 1, X)[:, None]                        # loop the track with a 4 s crossfade so the bed runs the whole video
    m = np.concatenate([m[:-X], m[-X:] * (1 - fade) + m[:X] * fade, m[X:]])
    lay(0.0, TOTAL, 0.0, hi=-24.0, lo=-33.0)
    mx = (vo + eng + bed)[:int(TOTAL * SR)]
    with wave.open(str(W / 'mix.wav'), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mx, -1, 1) * 32767).astype('<i2').tobytes())
    mj = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(W / 'mix.wav'), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    j = json.loads(mj[mj.rindex('{'):mj.rindex('}') + 1])
    run('-i', str(W / 'video.mp4'), '-i', str(W / 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af',
        f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:linear=true,aresample=48000",
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', str(out))
    return TOTAL, starts, cues

if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'test'; only = set(sys.argv[2:])
    names = TEST if mode == 'test' else ORDER
    for s in S:
        if s['name'] in names and (not only or s['name'] in only): print(s['name'], round(render(s), 2), flush=True)
    if not only:
        tot, starts, cues = mix(names, W / f'fly-the-route-{mode}.mp4'); print('total', round(tot, 2)); print({k: round(v, 2) for k, v in starts.items()})
