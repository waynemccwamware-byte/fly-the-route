import subprocess, re, os
def meas(f):
    e = subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', e)[-1])
for fn in sorted(f for f in os.listdir('vo') if f.endswith('.wav')):
    p = 'vo/' + fn; I, P = meas(p); g = -16 - I
    if abs(g) < .3: continue
    r = subprocess.run(['ffmpeg','-y','-hide_banner','-i',p,'-af',f'volume={g:.2f}dB,alimiter=limit=0.84:attack=2:release=50:level=disabled','-ar','48000','vo/t.wav'],capture_output=True,text=True)
    assert r.returncode == 0, r.stderr[-300:]; os.replace('vo/t.wav', p); I2, P2 = meas(p); print(fn, round(I2,1), round(P2,1))
