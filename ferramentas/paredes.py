# Finds stretches of a screen recording where the camera stares at a blank wall
# (low brightness spread in the 18-60% band of the frame height).
#   D:\Claude\ComfyUI\venv\Scripts\python.exe ferramentas\paredes.py <video.mp4> [--limite 9]
import argparse, os, sys
import av, numpy as np

p = argparse.ArgumentParser()
p.add_argument('video')
p.add_argument('--limite', type=float, default=9)
a = p.parse_args()
if not os.path.isfile(a.video):
    sys.exit(f'arquivo não encontrado: {a.video}')

trechos, dur = [], 0.0  # [inicio, fim, std_min]
with av.open(a.video) as c:
    for f in c.decode(video=0):
        g = f.to_ndarray(format='gray')
        h = g.shape[0]
        s = float(np.std(g[int(.18 * h):int(.60 * h)]))
        t = float(f.time)
        dur = max(dur, t)
        if s >= a.limite:
            continue
        if trechos and t - trechos[-1][1] < 0.5:
            trechos[-1][1] = t
            trechos[-1][2] = min(trechos[-1][2], s)
        else:
            trechos.append([t, t, s])

trechos = [x for x in trechos if x[1] - x[0] >= 0.3]
for i, f, s in trechos:
    print(f'{i:.1f}-{f:.1f} s  ({f - i:.1f} s, std min {s:.1f})')
print(f'{len(trechos)} trechos, {sum(f - i for i, f, _ in trechos):.1f} s de parede em {dur:.1f} s de vídeo')
