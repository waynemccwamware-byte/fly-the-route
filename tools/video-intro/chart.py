"""FAA Los Angeles Terminal Area Chart (public domain, FAA tile service, zoom 12) with the SFRA sample route drawn on it,
filmed as camera moves: chart_open.mp4 (beat 2's "On the chart, it looks fine") and chart_b05.mp4 (beat 5: the shelf numbers).
Usage: python3 chart.py"""
import math, subprocess, cv2, numpy as np
SRC = '/mnt/user-data/uploads/Downloads/la-tac-z12_690_1631.jpg'; OUT = '/home/claude/vid/cut'
im = cv2.imread(SRC); H0, W0 = im.shape[:2]; PAD = 1400
def px(lat, lon):
    n = 4096; x = (lon + 180) / 360 * n; y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return ((x - 690) * 256 + PAD, (y - 1631) * 256 + PAD)
canvas = np.full((H0 + 2 * PAD, W0 + 2 * PAD, 3), (23, 16, 11), np.uint8); canvas[PAD:PAD + H0, PAD:PAD + W0] = im
R = [px(34.20081, -119.20724), px(34.01025, -118.45673), px(33.88444, -118.35222), px(33.405, -118.41578)]   # KOXR SMO VPLSR KAVX
over = canvas.copy()
cv2.polylines(over, [np.int32(R)], False, (255, 0, 230), 14, cv2.LINE_AA)
for p in R: cv2.circle(over, (int(p[0]), int(p[1])), 16, (255, 0, 230), -1, cv2.LINE_AA)
base = cv2.addWeighted(over, 0.85, canvas, 0.15, 0)
LBL = {'sfc': (2876 + PAD, 1501 + PAD, 58, 30), 'b50': (2793 + PAD, 1981 + PAD, 66, 34)}   # floor: the SFC of "100/SFC"; ceiling: the 100 of "100/50"
def ease(f): return f * f * (3 - 2 * f)
def view(img, cx, cy, w):   # 16:9 view of width w (chart px) centred at cx, cy
    h = w * 9 / 16; M = np.float32([[1920 / w, 0, -(cx - w / 2) * 1920 / w], [0, 1080 / h, -(cy - h / 2) * 1080 / h]])
    return cv2.warpAffine(img, M, (1920, 1080), flags=cv2.INTER_AREA if w > 1920 else cv2.INTER_LINEAR)
def film(name, keys, dur, rings=()):
    """keys: [(t, cx, cy, w)], eased between; rings: [(t_on, label)] amber rings drawn on the chart from t_on"""
    tmp = f'{OUT}/.{name}.tmp.mp4'
    ff = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '1920x1080', '-r', '30', '-i', '-',
                           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
    for k in range(int(dur * 30)):
        t = k / 30; i = max(j for j in range(len(keys)) if keys[j][0] <= t) if t >= keys[0][0] else 0
        a = keys[i]; b = keys[min(i + 1, len(keys) - 1)]; f = 0 if b[0] == a[0] else ease(min(1, (t - a[0]) / (b[0] - a[0])))
        cx, cy, w = (a[n] + (b[n] - a[n]) * f for n in (1, 2, 3))
        img = base
        if any(t >= t0 for t0, _ in rings):
            img = base.copy()
            for t0, l in rings:
                if t >= t0:
                    g = min(1, (t - t0) / 0.4); x, y, rx, ry = LBL[l]; cv2.ellipse(img, (x, y), (int(rx * (1.4 - 0.4 * g)), int(ry * (1.4 - 0.4 * g))), 0, 0, 360, (60, 180, 245), 10, cv2.LINE_AA)
        ff.stdin.write(view(img, cx, cy, w).tobytes())
    ff.stdin.close(); assert ff.wait() == 0
    import os; os.replace(tmp, f'{OUT}/{name}.mp4')
OPEN0 = (1830 + PAD, 1175 + PAD, 2400); OPEN1 = (1830 + PAD, 2790 + PAD, 2400)   # route only, inside the chart (its white margin is x<620, y>3490); pans down to Avalon
film('chart_open', [(0, *OPEN0), (3.4, *OPEN1)], 3.4)
film('chart_b05', [(0, *OPEN1), (5.4, 2700 + PAD, 1800 + PAD, 2600), (7.6, 2790 + PAD, 1760 + PAD, 1500), (12.3, 2790 + PAD, 1760 + PAD, 1380)], 12.3,
     rings=[(8.2, 'sfc'), (8.9, 'b50')])   # on the words "floors" and "ceilings" (VO at 0.3)
print('ok')
