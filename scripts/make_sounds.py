# Génère des sons originaux (libres de droits) : clic, pop, whoosh, impact, ding, musique.
import numpy as np, wave, sys, os
SR = 44100
out = sys.argv[1] if len(sys.argv) > 1 else "public/sfx"
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)

def save(name, x, stereo=False):
    x = np.asarray(x, dtype=np.float64)
    peak = np.max(np.abs(x)) or 1
    x = x / peak * 0.89
    if x.ndim == 1: x = np.stack([x, x], 1)
    data = (x * 32767).astype(np.int16)
    with wave.open(f"{out}/{name}.wav", "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data.tobytes())

t = lambda d: np.arange(int(SR * d)) / SR
def env(n, a=0.002, d=0.1):
    tt = np.arange(n) / SR
    return np.minimum(tt / a, 1) * np.exp(-tt / d)
def lp(x, k):  # simple one-pole low-pass
    y = np.empty_like(x); acc = 0
    for i, v in enumerate(x): acc += k * (v - acc); y[i] = acc
    return y

# clic de souris satisfaisant : deux transitoires (appui + relâche) + corps grave
def click():
    n = int(SR * 0.12); x = np.zeros(n)
    for off, g in [(0, 1.0), (int(SR * 0.045), 0.55)]:
        m = int(SR * 0.03); tt = np.arange(m) / SR
        burst = rng.standard_normal(m) * np.exp(-tt / 0.0025)
        tone = np.sin(2 * np.pi * 3400 * tt) * np.exp(-tt / 0.004)
        body = np.sin(2 * np.pi * 180 * tt) * np.exp(-tt / 0.012)
        x[off:off + m] += g * (0.6 * burst + 0.5 * tone + 0.8 * body)
    return x
save("click", click())

# pop bulle (glissando descendant)
tt = t(0.16); f = 900 * np.exp(-tt * 18) + 180
save("pop", np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.001, 0.05))

# whoosh (bruit filtré, montée-descente)
tt = t(0.55); nz = rng.standard_normal(len(tt))
shape = np.sin(np.pi * tt / tt[-1]) ** 2
k = 0.02 + 0.25 * shape
y = np.empty_like(nz); acc = 0
for i, v in enumerate(nz): acc += k[i] * (v - acc); y[i] = acc
save("whoosh", y * shape)

# impact grave (pour le hook)
tt = t(0.9); f = 120 * np.exp(-tt * 6) + 38
sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.35)
crack = rng.standard_normal(len(tt)) * np.exp(-tt / 0.02) * 0.5
save("impact", np.tanh(2.2 * (sub + crack)))

# ding (CTA)
tt = t(1.2)
ding = sum(a * np.sin(2 * np.pi * fr * tt) * np.exp(-tt / d) for fr, a, d in [(1318.5, 1, .5), (2637, .35, .25), (1975.5, .3, .35)])
save("ding", ding * np.minimum(tt / 0.002, 1))

# musique : boucle 120 bpm, 24 s (kick, clap, hats, basse, accords pluck)
bpm = 120; beat = 60 / bpm; dur = 24; n = int(SR * dur)
mus = np.zeros((n, 2))
def add(sig, start, pan=0.0, g=1.0):
    i = int(start * SR); j = min(n, i + len(sig))
    if i >= n: return
    mus[i:j, 0] += sig[:j - i] * g * (1 - max(pan, 0))
    mus[i:j, 1] += sig[:j - i] * g * (1 + min(pan, 0))
kt = t(0.35); kick = np.sin(2 * np.pi * np.cumsum(150 * np.exp(-kt * 22) + 45) / SR) * np.exp(-kt / 0.18)
ct = t(0.2); clap = lp(rng.standard_normal(len(ct)), 0.5) * np.exp(-ct / 0.05)
ht = t(0.05); hat = (rng.standard_normal(len(ht)) - lp(rng.standard_normal(len(ht)), 0.3)) * np.exp(-ht / 0.012)
chords = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 65]]  # Am7 Fmaj7 Cmaj7 G7
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
def pluck(freq, d=0.45):
    tt = t(d)
    s = sum(np.sin(2 * np.pi * freq * h * tt) / h ** 1.5 for h in (1, 2, 3, 4))
    return s * env(len(tt), 0.003, 0.18)
def bass(freq, d):
    tt = t(d); s = np.tanh(1.5 * np.sin(2 * np.pi * freq * tt))
    return s * np.minimum(tt / 0.01, 1) * np.minimum((d - tt) / 0.05, 1)
bars = int(dur / (4 * beat))
for b in range(bars):
    t0 = b * 4 * beat; ch = chords[b % 4]
    for q in range(4):
        add(kick, t0 + q * beat, g=1.0)
        if q in (1, 3): add(clap, t0 + q * beat, g=0.45)
        for e in range(2): add(hat, t0 + q * beat + e * beat / 2 + beat / 4, pan=0.3, g=0.18)
    add(bass(mtof(ch[0] - 24), 4 * beat * 0.95), t0, g=0.35)
    for s, step in enumerate([0, 1.5, 3, 4.5, 6, 7]):
        note = ch[(s + b) % 4] + 12
        add(pluck(mtof(note)), t0 + step * beat / 2, pan=(-0.4 if s % 2 else 0.4), g=0.22)
fade = np.minimum(np.arange(n) / (SR * 0.3), 1) * np.minimum((n - np.arange(n)) / (SR * 1.5), 1)
mus *= fade[:, None]
save("music", np.tanh(mus * 1.2))
print("ok")
