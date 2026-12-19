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
CARDS = dict(B.CARDS, title=g_title, q=g_plan_q, sfra=tag('LA SFRA', 'over LAX at 3,500'))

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
def pushin(src, t0, t1, hold, keys, c=(960, 520)):
    h = hashlib.md5(repr((str(src), t0, t1, hold, keys, c, 4)).encode()).hexdigest()[:10]; out = G / f'pz_{h}.mp4'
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
        if z > 1.001:
            for x0, y0, x1, y1 in ui_rects(last, z, c[1]): o[y0:y1, x0:x1] = last[y0:y1, x0:x1]
        enc.stdin.write(o.tobytes()); n += 1
    dec.kill(); enc.stdin.close(); assert enc.wait() == 0; tmp.rename(out); return out

# ---------- segments ----------
# part: dict(src, t0, t1, hold=0, zoom=[(t,z)...], crop='w:h:x:y', eng=None|(src, t0))  — eng: engine sound to lay under this part
S = []
def P(src, t0, t1, hold=0, **k): return dict(src=src, t0=t0, t1=t1, hold=hold, **k)
def seg(name, parts, vo=(), ov=(), fi=0, fo=0, fx=None, eng=True): S.append(dict(name=name, parts=parts, vo=list(vo), ov=list(ov), fi=fi, fo=fo, fx=fx, eng=eng))
DLG = '1100:619:500:110'; R3 = '1700:956:110:110'   # rec.mp4: Fly dialog close-up; 3-D views clear of the top-centre smudge
seg('s01', [P('SFRA', 0.0, 4.5)], fi=1.0)
seg('s02', [P('SFRA', 4.5, 6.8), P('SFRA', 56.0, 57.6), P('SFRA', 116.0, 119.3), P('CHO', 0, 3.4, eng=('SFRA', 119.3))], vo=[('b02', 0.2)], ov=[('sfra', 4.0, 7.2)])
seg('s03', [P('SFRA', 33.6, 36.6, zoom=[(0.2, 1.0), (2.8, 1.35)]), P('SFRA', 164.0, 168.3, zoom=[(0.0, 1.05), (3.6, 1.35)])], vo=[('b03', 0.3)], fo=0.6)
seg('s04', [P('SFRA', 60.0, 65.0)], ov=[('title', 0.4, 99)], fi=0.6, fo=0.5, fx='blur')
# engine runs unbroken under the dialog and all three views (the app's own takeoff-roll sound, laid continuously)
seg('s15', [P('R', 145.3, 147.6, crop=DLG, eng=('SFRA', 0.0)), P('R', 149.6, 152.0, crop=R3, eng=('SFRA', 2.3)), P('R', 154.0, 156.0, crop=R3, eng=('SFRA', 4.7)),
            P('R', 159.3, 163.0, crop=R3, eng=('SFRA', 6.7))], vo=[('b15', 0.3)])
# one continuous forward flight: b16 over Camarillo (in, red) with Point Mugu ahead (yellow); "Camarillo's" lands while still in it,
# "and then Point Mugu's" just as Mugu turns red (src 32); one smooth push-in from "Oops", held through the freeze
seg('s16', [P('SFRA', 15.8, 35.4, 2.0, zoom=[(11.3, 1.0), (13.6, 1.35)])], vo=[('b16', 0.3), ('b17', 11.4)], ov=[('q', 19.2, 99)])
seg('s18', [P('SFRA', 35.4, 35.44, 19.56, zoom=[(0, 1.35)])], vo=[('b18', 0.4), ('b18r', 8.0)], ov=[('plan1', 0.0, 99)], fx='blur', eng=False)
TEST = ['s01', 's02', 's03', 's04', 's15', 's16', 's18']

def plen(p): return p['t1'] - p['t0'] + p['hold']
def render(s):
    ins, fl, labs = [], [], []
    for k, p in enumerate(s['parts']):
        src, t0, t1, hold = SRC[p['src']], p['t0'], p['t1'], p['hold']
        if 'zoom' in p: src, t0, t1, hold = pushin(src, t0, t1, hold, p['zoom']), 0, plen(p), 0
        ins += ['-ss', f'{t0:.3f}', '-t', f'{t1 - t0:.3f}', '-i', str(src)]
        f = f'[{k}:v]fps=30' + (f',crop={p["crop"]}' if 'crop' in p else '') + ',scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,setsar=1'
        if hold: f += f',tpad=stop_mode=clone:stop_duration={hold}'
        fl.append(f + f',trim=duration={plen(p):.3f},format=yuv420p,setpts=PTS-STARTPTS[p{k}]'); labs.append(f'[p{k}]')
    k = len(s['parts']); fl.append(f"{''.join(labs)}concat=n={k}:v=1:a=0[v0]"); cur = 'v0'
    if s['fx'] == 'blur': fl.append(f'[{cur}]gblur=sigma=14,eq=brightness=-0.06[vb]'); cur = 'vb'
    tot = sum(plen(p) for p in s['parts'])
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
            e = p.get('eng') or ((p['src'], p['t0']) if p['src'] in APP else None)
            if e:
                x = pcm(APP[e[0]], e[1], plen(p)); r = int(0.03 * SR); ramp = np.linspace(0, 1, r)[:, None]; x[:r] *= ramp; x[-r:] *= ramp[::-1]
                i = int(a * SR); eng[i:i + len(x)] += x
            a += plen(p)
    tt = np.arange(N) / SR; e_l = -31.0
    eng *= (10 ** ((duck(tt, spans, -25.0, -33.0) - e_l) / 20))[:, None]
    m = pcm(MUSIC); m_l = lufs(m[:SR * 60]); bed = np.zeros_like(vo)
    def lay(t0, t1, off, hi=-27.0, lo=-36.0):
        a, b = int(t0 * SR), min(N, int(t1 * SR)); sg = m[int(off * SR): int(off * SR) + (b - a)].copy(); x = tt[a:a + len(sg)]
        g = 10 ** ((duck(x, spans, hi, lo) - m_l) / 20) * np.clip((x - t0) / 1.5, 0, 1) * np.clip((t1 - x) / 2.0, 0, 1); bed[a:a + len(sg)] += sg * g[:, None]
    if 's04' in starts: lay(0.0, starts['s04'] + length(W / 's04.mp4') + 1.5, 0.0)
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
    names = TEST if mode == 'test' else [s['name'] for s in S]
    for s in S:
        if s['name'] in names and (not only or s['name'] in only): print(s['name'], round(render(s), 2), flush=True)
    if not only:
        tot, starts, cues = mix(names, W / f'fly-the-route-{mode}.mp4'); print('total', round(tot, 2)); print({k: round(v, 2) for k, v in starts.items()})
