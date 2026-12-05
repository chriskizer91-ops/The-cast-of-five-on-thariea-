"""Original sound design for the Kore + Io airship scene. No voices. Everything is made from scratch here."""
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
import os
DUR = float(os.environ.get("DUR", "25.95"))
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


