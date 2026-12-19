"""Join the rendered segments (concat, copy), mix VO + music bed to -16 LUFS, write captions and the YouTube description."""
import subprocess, json, re, wave, pathlib
import numpy as np
from build import S, W, V, DUR, LINES, MUSIC, length, run
SR = 48000
def pcm(f, ch=2):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-i', str(f), '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch).copy()
starts, t = {}, 0.0
for s in S: starts[s['name']] = t; t += length(W / f"{s['name']}.mp4")
TOTAL = t
(W / 'list.txt').write_text(''.join(f"file '{W / (s['name'] + '.mp4')}'\n" for s in S))
run('-f', 'concat', '-safe', '0', '-i', str(W / 'list.txt'), '-c', 'copy', str(W / 'video.mp4'))
N = int(TOTAL * SR) + SR; mix = np.zeros((N, 2), np.float32); spans, cues = [], []
for s in S:
    for take, at in s['vo']:
        v = pcm(V / f'vo/{take}.wav'); a = starts[s['name']] + at; i = int(a * SR); mix[i:i + len(v)] += v
        spans.append((a, a + len(v) / SR)); cues.append((take, a, a + len(v) / SR))
m = pcm(MUSIC)
def lufs(x):
    p = W / '.l.wav'
    with wave.open(str(p), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(p), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1])
m_l = lufs(m[:SR * 60]); HI, LO = -29.0, -37.0
def bed(t0, t1, off):
    a, b = int(t0 * SR), int(t1 * SR); seg = m[int(off * SR): int(off * SR) + (b - a)].copy(); tt = t0 + np.arange(len(seg)) / SR
    g = np.full(len(seg), HI)
    for s0, s1 in spans: k = np.clip(np.minimum(tt - (s0 - 0.6), (s1 + 0.6) - tt) / 0.6, 0, 1); g = np.minimum(g, HI - (HI - LO) * k)
    gain = 10 ** ((g - m_l) / 20) * np.clip((tt - t0) / min(2.0, (t1 - t0) / 4), 0, 1) * np.clip((t1 - tt) / 2.5, 0, 1)
    mix[a:a + len(seg)] += seg * gain[:, None]
bed(0.0, starts['s05'] + 2.0, 0.0)
bed(starts['s19'] - 0.5, starts['s20'] + 1.5, 30.0)
bed(starts['s28'] - 0.5, TOTAL, 60.0)
mix = mix[:int(TOTAL * SR)]
with wave.open(str(W / 'mix.wav'), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
mj = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(W / 'mix.wav'), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(mj[mj.rindex('{'):mj.rindex('}') + 1])
final = V / 'final'; final.mkdir(exist_ok=True); outv = final / 'fly-the-route-intro.mp4'
run('-i', str(W / 'video.mp4'), '-i', str(W / 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
    '-af', f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,aresample=48000",
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', str(outv))
# captions: each take split into sentences, timed by their share of the letters
def ts(x): h, r = divmod(x, 3600); mm, s = divmod(r, 60); return f'{int(h):02d}:{int(mm):02d}:{s:06.3f}'.replace('.', ',')
subs = []
for take, a, b in cues:
    text = LINES[take].replace('...', '…'); parts = [p for p in re.split(r'(?<=[.!?:…])\s+', text) if p]; tot = sum(len(p) for p in parts); x = a
    for p in parts: d = (b - a) * len(p) / tot; subs.append((x, x + d - 0.05, p)); x += d
srt = ''.join(f'{i + 1}\n{ts(a)} --> {ts(b)}\n{x}\n\n' for i, (a, b, x) in enumerate(subs))
(final / 'fly-the-route-intro.srt').write_text(srt); (final / 'fly-the-route-intro.en_US.srt').write_text(srt)
def mmss(x): return f'{int(x // 60)}:{int(x % 60):02d}'
ch = [(0, 'Pre-fly the LA SFRA'), (starts['s05'], 'Why pre-fly in 3-D'), (starts['s09'], 'Enter your route'), (starts['s12'], 'Map, profile and obstacles'),
      (starts['s15'], 'Fly it'), (starts['s16'], 'Gotcha: two Class Ds on the climb-out'), (starts['s20'], 'Gotcha: the 5,000 ft shelf'),
      (starts['s23'], 'Coastal route: Van Nuys'), (starts['s25'], 'Trona Gap'), (starts['s26'], 'Hudson River'), (starts['s27'], 'Limits'), (starts['s28'], 'Catalina')]
desc = f"""Pre-fly your VFR route through 3-D airspace. Fly the Route is a free GeezerGeek Pilot web app: enter a route the way you'd file it (or paste it from ForeFlight), see it against the FAA's Class B, C and D airspace and the Prohibited and Restricted areas in a vertical profile and in 3-D, then fly it, to catch the gotchas and plan around them before you climb into the airplane.

Open GeezerGeek Pilot Apps and pick Fly the Route:
https://geezer-geek-pilot-control-panel.netlify.app/

Chapters
{chr(10).join(f'{mmss(t)} {n}' for t, n in ch)}

Advisory only: for planning on the ground, not for navigation. TFRs and airspace hours aren't shown; get a full briefing. Airspace from the FAA; imagery Esri World Imagery. Sample routes are built with intentional gotchas.

Music: "Acoustic Guitar 1" by Audionautix is licensed under a Creative Commons Attribution 4.0 license. https://creativecommons.org/licenses/by/4.0/
"""
(final / 'youtube-description.txt').write_text(desc)
print(json.dumps({'total': round(TOTAL, 2), 'starts': {k: round(v, 1) for k, v in starts.items()}}))
