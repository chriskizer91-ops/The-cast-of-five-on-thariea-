"""Original sound design for the Kore + Io airship scene. No voices. Everything is made from scratch here."""
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
DUR = 25.95
N = int(SR * DUR)
rng = np.random.default_rng(7)
S1, S2, S3 = 0.0, 10.0, 15.9          # where each clip starts in the cut


def buf():
    return np.zeros((N, 2))


def t_(d):
    return np.arange(int(d * SR)) / SR


def place(bus, x, at, gain=1.0, pan=0.0):
    """Add a mono or stereo sound into a bus at time 'at' (s), pan -1..1."""
    i = int(at * SR)
    if i >= N:
        return
    if x.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        x = np.stack([x * l, x * r], 1) * 1.414
    x = x[: N - i]
    bus[i:i + len(x)] += x * gain


def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, hi], 'bandpass', fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'lowpass', fs=SR, output='sos'), x, axis=0)


def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'highpass', fs=SR, output='sos'), x, axis=0)


def noise(d):
    return rng.standard_normal(int(d * SR))


def brown(d):
    x = np.cumsum(noise(d)); x = hp(x, 20); return x / (np.abs(x).max() + 1e-9)


def env(d, a, r, shape=6.0):
    t = t_(d); e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-shape * np.maximum(0, t - a) / max(r, 1e-4))
    return e


def reverb(x, secs, mix, damp=4000):
    n = int(secs * SR)
    ir = rng.standard_normal((n, 2)) * np.exp(-6.9 * np.arange(n) / n)[:, None]
    ir = lp(ir, damp); ir[:int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))[:, None]
    ir /= np.sqrt((ir ** 2).sum(0))
    wet = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[:N] for c in range(2)], 1)
    return x * (1 - mix) + wet * mix


# ---------------- sound pieces ----------------
def footstep(hollow=320):
    d = 0.18; t = t_(d)
    thump = np.sin(2 * np.pi * (95 - 40 * t) * t) * np.exp(-t * 45)
    click = hp(noise(d), 1500) * np.exp(-t * 90) * 0.35
    body = bp(noise(d), hollow * 0.8, hollow * 1.3) * np.exp(-t * 30) * 0.9
    return (thump + click + body) * 0.5


def creak(d=0.7, f0=180, f1=240):
    t = t_(d); f = np.linspace(f0, f1, len(t)) * (1 + 0.04 * np.sin(2 * np.pi * 7 * t))
    ph = np.cumsum(f) / SR
    saw = (ph % 1.0) * 2 - 1
    pulses = (np.sin(2 * np.pi * ph) > 0.92).astype(float)
    x = bp(saw * 0.4 + pulses, 250, 1800) * np.sin(np.pi * t / d) ** 2
    return x * 0.25


def small_bell(f):
    d = 0.9; t = t_(d); x = 0
    for k, a, dec in [(1, 1, 5), (2.76, 0.5, 8), (5.4, 0.25, 12), (8.93, 0.12, 18)]:
        x = x + a * np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6)) * np.exp(-dec * t)
    return x * np.minimum(1, t / 0.002) * 0.12


def jingle(n=4, lo=2300, hi=3400):
    out = np.zeros(int(1.2 * SR))
    for _ in range(n):
        b = small_bell(rng.uniform(lo, hi)); i = int(rng.uniform(0, 0.12) * SR)
        out[i:i + len(b)] += b[:len(out) - i]
    return out


def big_bell(f=196, d=5.0):
    t = t_(d); x = 0
    for k, a, dec in [(0.5, 0.6, 0.6), (1, 1, 0.9), (1.19, 0.5, 1.3), (1.5, 0.35, 1.6), (2, 0.4, 2.0), (2.52, 0.25, 2.8), (3.0, 0.15, 3.5), (4.07, 0.1, 4.5)]:
        x = x + a * np.sin(2 * np.pi * f * k * t) * np.exp(-dec * t)
    return x * np.minimum(1, t / 0.004) * 0.3


def whoosh(d, lo=300, hi=3000, up=True):
    t = t_(d); x = noise(d); out = np.zeros_like(x)
    steps = 40; seg = len(x) // steps
    for s in range(steps):
        k = s / steps if up else 1 - s / steps
        c = lo * (hi / lo) ** k
        y = bp(x[s * seg:(s + 1) * seg + 2000], c * 0.7, min(c * 1.4, 20000))
        out[s * seg:s * seg + len(y)] += y[:len(out) - s * seg] * np.hanning(len(y))[:len(out) - s * seg]
    return out * np.sin(np.pi * t / d) ** 1.5 * 0.5


def thunder(d=3.5, crack=1.0):
    t = t_(d)
    cr = hp(noise(d), 800) * np.exp(-t * 25) * crack
    rumble = lp(brown(d), 160) * (np.minimum(1, t / 0.08) * np.exp(-t * 1.2)) * (1 + 0.5 * np.sin(2 * np.pi * 2.3 * t))
    return (cr * 0.7 + rumble * 1.6) * 0.6


def zap(d=0.5):
    t = t_(d); sq = np.sign(np.sin(2 * np.pi * rng.uniform(40, 70) * t))
    x = bp(noise(d) * (0.5 + 0.5 * sq), 1800, 7000) * np.exp(-t * 7)
    return x * 0.6


def boom(d=3.0):
    t = t_(d); f = 70 * np.exp(-t * 2) + 28
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    body = lp(noise(d), 600) * np.exp(-t * 4)
    return (sub * 1.2 + body * 0.8) * np.minimum(1, t / 0.004) * 0.7


def fire_crackle(d, density=40):
    out = lp(brown(d), 300) * 0.25
    for _ in range(int(d * density)):
        i = rng.integers(0, len(out) - 800); g = rng.uniform(0.05, 0.4)
        out[i:i + 800] += bp(rng.standard_normal(800), 1200, 5000) * np.exp(-np.arange(800) / 90) * g
    return out


def chime_note(f, d=2.2):
    t = t_(d)
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t * 3) + 0.15 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 5)
    return x * np.minimum(1, t / 0.003) * np.exp(-t * 2.2) * 0.12


def shimmer(d):
    t = t_(d); out = np.zeros(len(t))
    for f in [2093, 2637, 3136, 3951, 4699]:
        out += np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * (0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(5, 11) * t))
    return out * 0.02


def void_hum(d):
    t = t_(d); f = 46
    x = sum(np.sin(2 * np.pi * f * k * (1 + dt) * t) / k for k, dt in [(1, 0), (1, 0.006), (2, -0.004), (3, 0.003)])
    x *= 0.6 + 0.4 * np.sin(2 * np.pi * 3.2 * t)
    grit = bp(noise(d), 200, 900) * 0.25 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.7 * t))
    return (x * 0.35 + grit) * 0.5


def reverse_swell(d=1.2, f=110):
    t = t_(d); x = big_bell(f, d)[::-1] + bp(noise(d), 300, 3000) * (t / d) ** 3 * 0.3
    return x * (t / d) ** 2


def page_flutter(d=0.5):
    out = np.zeros(int(d * SR))
    for k in range(9):
        i = int(k / 9 * d * SR); n = 1200
        out[i:i + n] += bp(rng.standard_normal(n), 2000, 8000) * np.exp(-np.arange(n) / 250) * 0.25
    return out


# ---------------- buses ----------------
amb, out_fol, in_fol, magic, music = buf(), buf(), buf(), buf(), buf()

# --- ambience: wind over the deck (clips 1 and 2), hushed inside the corridor (clip 3)
w = np.stack([lp(brown(DUR), 900), lp(brown(DUR), 900)], 1)
tt = np.arange(N) / SR
gust = 0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * tt) * np.sin(2 * np.pi * 0.047 * tt + 1)
wind_lvl = np.interp(tt, [0, 0.5, 15.6, 16.2, DUR], [0, 0.55, 0.55, 0.12, 0.12])
amb += w * (gust * wind_lvl)[:, None] * 0.6
hiss = np.stack([bp(noise(DUR), 2500, 7000), bp(noise(DUR), 2500, 7000)], 1)
amb += hiss * (wind_lvl * 0.012)[:, None]
for at, pan in [(1.2, -0.6), (3.6, 0.5), (11.0, -0.4), (17.2, 0.6), (21.5, -0.5)]:
    place(amb, creak(rng.uniform(0.6, 1.0), rng.uniform(150, 220), rng.uniform(200, 290)), at, 0.8, pan)

# --- clip 1: calm, then the vortex opens over the city and the strike lands
place(amb, jingle(3), S1 + 1.0, 0.5, -0.4)                        # Kore's bells as she shifts at the rail
place(amb, jingle(2), S1 + 2.6, 0.35, -0.3)
place(magic, whoosh(2.2, 60, 900, True) * 1.4, S1 + 3.4, 1.0)      # the sky starts to turn
place(magic, void_hum(5.5) * np.linspace(0, 1, int(5.5 * SR)) ** 0.5, S1 + 4.4, 1.2)
place(magic, zap(0.7), S1 + 5.0, 0.9, 0.0)                         # the beam comes down
place(magic, boom(3.0), S1 + 5.05, 0.9)
for at, pan, c in [(5.6, -0.7, 0.6), (6.1, 0.6, 1.0), (7.0, -0.3, 1.0), (7.6, 0.5, 0.8), (9.0, -0.6, 1.0)]:
    place(magic, zap(0.35), S1 + at, 0.6, pan)
    place(amb, thunder(3.0, c), S1 + at + 0.05, 0.9, pan * 0.5)
place(magic, boom(3.2), S1 + 7.5, 1.3)                              # the burst in the city
place(magic, whoosh(1.4, 200, 3000, False) * 1.6, S1 + 7.9, 1.0)    # the shock ring sweeps out
place(amb, fire_crackle(8.0), S1 + 7.8, 0.9, 0.0)
for at, pan in [(8.1, -0.8), (8.4, 0.7), (8.9, 0.3), (9.4, -0.4)]:
    place(magic, boom(1.6) * 0.5, S1 + at, 0.6, pan)               # fireballs landing

# --- clip 2: the thing over the mountain; they turn and run across the deck
place(magic, void_hum(6.0) * np.linspace(1, 0.3, int(6.0 * SR)), S2, 0.9)
place(out_fol, whoosh(0.6, 400, 2500, True), S2 + 1.5, 0.7, 0.2)    # cloaks turning
for k, at in enumerate(np.arange(2.05, 5.7, 0.29)):                 # two runners on the planks
    place(out_fol, footstep(300), S2 + at, 0.9, -0.35)
    place(out_fol, footstep(360), S2 + at + 0.14, 0.75, 0.35)
    if k % 2 == 0:
        place(out_fol, jingle(2), S2 + at + 0.14, 0.4, 0.4)          # Kore's bells as she runs
place(out_fol, whoosh(3.5, 500, 1500, True) * 0.5, S2 + 2.0, 0.6)   # coats flapping

# --- clip 3: down the corridor, Io's book, Kore's void orbs
for k, at in enumerate(np.arange(0.05, 3.2, 0.3)):
    place(in_fol, footstep(260), S3 + at, 1.0, -0.3)
    place(in_fol, footstep(300), S3 + at + 0.15, 0.85, 0.3)
    if k % 2 == 0:
        place(in_fol, jingle(2), S3 + at + 0.15, 0.45, 0.35)
place(in_fol, footstep(240) * 1.3, S3 + 3.35, 1.0, -0.3)            # they stop
place(in_fol, jingle(5), S3 + 3.45, 0.55, 0.35)
place(in_fol, footstep(220) * 1.6, S3 + 4.05, 0.9, -0.25)           # the book thumps open
place(in_fol, page_flutter(0.5), S3 + 4.1, 0.8, -0.25)
# Io's gold rune ring: a bright rising arpeggio, then a shimmer that holds
for i, f in enumerate([587.3, 740.0, 880.0, 1108.7, 1318.5, 1760.0]):
    place(magic, chime_note(f), S3 + 4.85 + i * 0.07, 1.0, -0.5 + i * 0.08)
place(magic, whoosh(1.2, 800, 6000, True) * 0.6, S3 + 4.7, 1.0, -0.3)
sh = shimmer(5.2) * np.minimum(1, t_(5.2) / 0.4) * np.minimum(1, (5.2 - t_(5.2)) / 0.8)
place(magic, sh, S3 + 5.0, 1.0, -0.35)
# Kore: the void gathers at her hand, then the orbs
place(magic, reverse_swell(1.3, 98), S3 + 5.75, 1.3, 0.35)
place(magic, void_hum(3.2) * np.minimum(1, t_(3.2) / 0.3), S3 + 7.0, 1.5, 0.3)
place(magic, boom(2.2) * 0.7, S3 + 7.05, 1.0, 0.3)
for at, pan in [(7.5, 0.7), (7.9, 0.1), (8.3, 0.9), (8.8, 0.4), (9.2, 0.8)]:
    place(magic, whoosh(0.5, 150, 1200, rng.random() > 0.5), S3 + at, 0.7, pan)   # orbs circling
    place(magic, zap(0.25) * 0.5, S3 + at + 0.1, 0.5, pan)
place(magic, big_bell(146.8, 4.0), S3 + 9.3, 0.9, 0.2)            # a low toll to end on

# --- music: a low D minor bed that swells into the last clip
def pad(freqs, d):
    t = t_(d); x = 0
    for f in freqs:
        for dt in (-0.004, 0.0, 0.005):
            ph = np.cumsum(np.full(len(t), f * (1 + dt))) / SR
            x = x + ((ph % 1) * 2 - 1)
    x = lp(x, 900) / (len(freqs) * 3)
    return x * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 1.0)

chords = [(0.0, 5.0, [73.4, 146.8, 174.6, 220.0]),       # Dm
          (5.0, 5.0, [58.3, 116.5, 174.6, 233.1]),       # Bb
          (10.0, 5.9, [49.0, 98.0, 146.8, 233.1]),       # Gm
          (15.9, 5.0, [55.0, 110.0, 164.8, 277.2]),      # A
          (20.9, 5.05, [73.4, 146.8, 220.0, 293.7, 349.2])]  # Dm, open
for at, d, fr in chords:
    place(music, pad(fr, d + 0.8), at, 1.0)
lvl = np.interp(tt, [0, 4, 7.5, 10, 15.9, 20.9, 25.0, DUR], [0.2, 0.35, 0.2, 0.3, 0.45, 0.6, 0.6, 0])
music *= lvl[:, None]
# a music-box line over the last clip (her bells, as a tune)
for i, (b, f) in enumerate([(0, 587.3), (0.5, 698.5), (1.0, 880.0), (1.5, 830.6), (2.0, 698.5), (2.75, 587.3), (3.5, 554.4), (4.25, 587.3)]):
    place(music, chime_note(f * 2, 1.6) * 0.8, S3 + 5.6 + b * 0.95, 1.0, 0.15)

# ---------------- mix ----------------
out_fol = reverb(out_fol, 1.2, 0.18, 6000)
in_fol = reverb(in_fol, 0.7, 0.30, 5000)
magic = reverb(magic, 2.4, 0.35, 7000)
music = reverb(music, 3.0, 0.40, 5000)
mix = amb * 0.9 + out_fol * 1.0 + in_fol * 1.0 + magic * 1.0 + music * 0.9
mix = hp(mix, 25)
fade = np.interp(tt, [0, 0.4, DUR - 0.7, DUR], [0, 1, 1, 0])[:, None]
mix *= fade
mix /= np.percentile(np.abs(mix), 99.95) + 1e-9
mix = np.tanh(mix * 1.1) * 0.89                                   # soft limiter, never over -1 dB
wavfile.write('/home/claude/work/sound.wav', SR, (mix * 32767).astype(np.int16))
print('done', mix.shape, float(np.abs(mix).max()))
