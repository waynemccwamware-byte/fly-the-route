"""VO cleanup: per take, gain to ~-20 LUFS (peak-capped), 80 Hz high-pass, RNNoise (std), trim silences (keep 0.15 s), then
loudnorm to -16 LUFS (TP -1.5). b18r also gets the radio treatment. Writes vo/<id>.wav (48 kHz mono)."""
import subprocess, re, sys, os, json
def run(a): return subprocess.run(a, capture_output=True, text=True)
def meas(f):
    e = run(['ffmpeg','-hide_banner','-i',f,'-af','ebur128=peak=true','-f','null','-']).stderr
    I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1]); P = float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', e)[-1]); return I, P
out = {}
for fn in sorted(os.listdir('vo-raw')):
    b = fn.rsplit('.',1)[0]; src = 'vo-raw/' + fn; I, P = meas(src)
    g = min(-20 - I, -2 - P)
    trim = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.15,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.25,areverse'
    chain = f'highpass=f=80,volume={g:.1f}dB,arnndn=m=rnn/std.rnnn,{trim}'
    if b == 'b18r':
        chain += ',highpass=f=350,lowpass=f=2800,acompressor=threshold=-24dB:ratio=6:attack=5:release=60,volume=6dB,alimiter=limit=0.7'
    chain += ',loudnorm=I=-16:TP=-1.5:LRA=11'
    r = run(['ffmpeg','-y','-hide_banner','-i',src,'-af',chain,'-ar','48000','-ac','1','vo/'+b+'.tmp.wav'])
    assert r.returncode == 0, r.stderr[-400:]
    if b == 'b18r':   # radio: light static under the call, a squelch click at each end
        d = float(run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0','vo/'+b+'.tmp.wav']).stdout)
        fc = (f"anoisesrc=d={d+0.5}:c=pink:a=0.035:r=48000,highpass=f=400,lowpass=f=3500[n];"
              f"anoisesrc=d=0.09:c=white:a=0.5:r=48000,highpass=f=1200,afade=t=out:st=0.02:d=0.07[k1];"
              f"anoisesrc=d=0.12:c=white:a=0.5:r=48000,highpass=f=1200,afade=t=out:st=0.03:d=0.09[k2];"
              f"[0:a]adelay=250|250[v];[k2]adelay={int((d+0.3)*1000)}|{int((d+0.3)*1000)}[k2d];"
              f"[n][v][k1][k2d]amix=inputs=4:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5")
        r = run(['ffmpeg','-y','-hide_banner','-i','vo/'+b+'.tmp.wav','-filter_complex',fc,'-ar','48000','-ac','1','vo/'+b+'.tmp2.wav'])
        assert r.returncode == 0, r.stderr[-600:]; os.replace('vo/'+b+'.tmp2.wav','vo/'+b+'.tmp.wav')
    os.replace('vo/'+b+'.tmp.wav','vo/'+b+'.wav')
    d = float(run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0','vo/'+b+'.wav']).stdout)
    I2, P2 = meas('vo/'+b+'.wav'); out[b] = round(d,2); print(b, f'{I:.1f}->{I2:.1f} LUFS peak {P2:.1f} len {d:.1f}s', flush=True)
json.dump(out, open('vo/durations.json','w'), indent=1)
print('total', round(sum(out.values()),1))
