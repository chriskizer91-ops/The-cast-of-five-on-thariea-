"""Sound for the 48-second cut. Six clips, all sound made here, no voices."""
import os
os.environ['DUR'] = '48.3'
from sfx import *

# ---- real recordings from the sound library replace the made-up thunder and burning-city sound ----
def _load(name):
    sr_, x = wavfile.read(f'/home/claude/work/lib/{name}.wav'); x = x.astype(float).mean(1) / 32768
    if sr_ != SR: x = signal.resample_poly(x, SR, sr_)
    return x
_TH = [_load('thunder-1-big-roll'), _load('thunder-2-short'), _load('thunder-3-crack-and-roll')]
_EX = _load('explosions-burning-city-bed')
_thn = [0]
def thunder(d=3.0, crack=1.0):
    x = _TH[_thn[0] % 3]; _thn[0] += 1
    return x * (0.55 + 0.45 * crack) * 0.9
def fire_crackle(d, density=40):
    n = int(d * SR); reps = int(np.ceil(n / len(_EX))) + 1
    x = np.concatenate([_EX if k % 2 == 0 else _EX[::-1] for k in range(reps)])[:n]   # long enough, no gap
    return x * np.minimum(1, np.arange(n) / (0.6 * SR)) * np.minimum(1, (n - np.arange(n)) / (1.0 * SR)) * 0.8

# where each clip starts in the cut, minus where it was trimmed from in its source (so events use source times)
A, B, C = 0.0, 5.0, 15.6               # calm rail, the thing over the city, turn and run
D = 21.5 - 3.3                         # corridor: book and orbs (source 3.3 to 10)
E, F = 28.24, 38.24                    # portals, stairs, the beam; the counterattack
tt = np.arange(N) / SR


def roar(d=2.5, f=55):
    """A huge low growl: a rough pitched buzz through moving vowel-like filters."""
    t = t_(d); fr = f * (1 + 0.15 * np.sin(2 * np.pi * 0.6 * t)) * (1 + 0.02 * rng.standard_normal(len(t)).cumsum() / 300)
    ph = np.cumsum(fr) / SR
    buzz = ((ph % 1) * 2 - 1) + 0.6 * lp(noise(d), 400)
    out = 0
    for c, w in [(320, 1), (700, 0.6), (1100, 0.3)]:
        out = out + bp(buzz, c * 0.7, c * 1.3) * w
    e = np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.8)
    return (out * e + lp(buzz, 120) * e * 0.8) * 0.5


def beam(d=1.2, f=300):
    t = t_(d); tone = np.sin(2 * np.pi * np.cumsum(np.linspace(f, f * 1.5, len(t))) / SR)
    x = tone * 0.4 + zap(d) * 0.8 + bp(noise(d), 3000, 9000) * 0.2
    return x * np.minimum(1, t / 0.02) * np.exp(-t * 2.2) * 0.7


def flyby(d=1.0, pan_from=-1, pan_to=1):
    """Something rushing past overhead: a whoosh that falls in pitch, panned across."""
    w = whoosh(d, 2500, 300, True)
    p = np.linspace(pan_from, pan_to, len(w))
    l, r = np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)
    return np.stack([w * l, w * r], 1) * 1.4


def portal(d=1.5, f=110):
    t = t_(d); sw = whoosh(d, 200, 1500, True)
    hum = sum(np.sin(2 * np.pi * f * k * t + 2 * np.sin(2 * np.pi * 3 * t)) / k for k in (1, 2, 3))
    return (sw + hum * 0.15) * np.minimum(1, t / 0.15) * np.minimum(1, (d - t) / 0.4)


def starburst(d=2.5):
    t = t_(d)
    crash = hp(noise(d), 2000) * np.exp(-t * 3) * 0.5
    return crash + boom(d) * 0.8 + shimmer(d) * 6 * np.exp(-t * 1.2)


amb, out_fol, in_fol, magic, music = buf(), buf(), buf(), buf(), buf()

# ---------- ambience: wind on deck, quiet inside (the corridor and the stairs) ----------
w = np.stack([lp(brown(DUR), 900), lp(brown(DUR), 900)], 1)
gust = 0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * tt) * np.sin(2 * np.pi * 0.047 * tt + 1)
wind = np.interp(tt, [0, 0.8, 21.2, 21.8, E + 4.3, E + 4.9, DUR], [0, 0.5, 0.55, 0.12, 0.12, 0.6, 0.6])
amb += w * (gust * wind)[:, None] * 0.6
amb += np.stack([bp(noise(DUR), 2500, 7000)] * 2, 1) * (wind * 0.012)[:, None]
for at, pan in [(1.5, -0.6), (3.8, 0.5), (16.4, -0.4), (23.4, 0.6), (E + 2.5, -0.5), (F + 1.4, 0.4)]:
    place(amb, creak(rng.uniform(0.6, 1.0), rng.uniform(150, 220), rng.uniform(200, 290)), at, 0.8, pan)

# ---------- A: calm at the rail under the swirling sky ----------
place(amb, jingle(3), A + 1.2, 0.4, 0.3)
place(amb, jingle(2), A + 3.3, 0.3, 0.35)
place(magic, shimmer(5.0) * np.sin(np.pi * t_(5.0) / 5.0), A, 0.6)   # the sky's colours
place(magic, whoosh(2.0, 60, 700, True) * 1.3, A + 3.3, 1.0)       # something stirs

# ---------- B: the thing hangs over the city, black holes open, the strike, the blast ----------
place(magic, void_hum(10.6) * np.interp(t_(10.6), [0, 2, 5, 7, 10.6], [0.5, 1, 1, 0.4, 0.6]), B, 1.3)
place(magic, roar(3.0, 48), B + 0.3, 0.8)
for at, pan in [(0.4, -0.3), (1.1, 0.2), (1.7, -0.1)]:
    place(magic, zap(0.4), B + at, 0.45, pan)                        # purple lightning under it
for at, pan in [(2.4, -0.7), (2.6, 0.7), (2.9, -0.2), (3.2, 0.4)]:
    place(magic, reverse_swell(0.6, 80) * 0.6, B + at, 1.0, pan)    # the holes tear open
    place(magic, boom(1.4) * 0.5, B + at + 0.6, 0.7, pan)
place(magic, flyby(1.0, -0.8, 0.6), B + 6.0, 1.0)                  # streaks across the sky
place(magic, flyby(1.0, 0.8, -0.4), B + 6.6, 0.8)
for at, pan, c in [(8.0, -0.4, 1.0), (8.5, 0.5, 1.0), (9.0, -0.2, 0.8)]:
    place(magic, zap(0.4), B + at, 0.7, pan)
    place(amb, thunder(3.0, c), B + at + 0.05, 0.9, pan * 0.5)
place(magic, boom(3.0), B + 8.1, 1.2)
place(amb, fire_crackle(2.6), B + 8.0, 0.8, 0.0)
place(magic, whoosh(1.0, 100, 4000, True) * 2.0, B + 9.6, 1.0)     # the blast comes at us
place(magic, boom(3.5), B + 10.15, 1.5)

# ---------- C: they watch, then turn and run across the deck ----------
place(amb, thunder(3.0, 0.5), C + 0.2, 0.7, 0.2)
place(out_fol, whoosh(0.6, 400, 2500, True), C + 1.5, 0.7, 0.2)
for k, at in enumerate(np.arange(2.05, 5.7, 0.29)):
    place(out_fol, footstep(300), C + at, 0.9, -0.35)
    place(out_fol, footstep(360), C + at + 0.14, 0.75, 0.35)
    if k % 2 == 0:
        place(out_fol, jingle(2), C + at + 0.14, 0.4, 0.4)
place(out_fol, whoosh(3.5, 500, 1500, True) * 0.5, C + 2.0, 0.6)

# ---------- D: inside, they stop; Io's book and runes, Kore's void orbs ----------
place(in_fol, footstep(240) * 1.3, D + 3.35, 1.0, -0.3)
place(in_fol, jingle(5), D + 3.45, 0.55, 0.35)
place(in_fol, footstep(220) * 1.6, D + 4.05, 0.9, -0.25)
place(in_fol, page_flutter(0.5), D + 4.1, 0.8, -0.25)
for i, f in enumerate([587.3, 740.0, 880.0, 1108.7, 1318.5, 1760.0]):
    place(magic, chime_note(f), D + 4.85 + i * 0.07, 1.0, -0.5 + i * 0.08)
place(magic, whoosh(1.2, 800, 6000, True) * 0.6, D + 4.7, 1.0, -0.3)
sh = shimmer(5.2) * np.minimum(1, t_(5.2) / 0.4) * np.minimum(1, (5.2 - t_(5.2)) / 0.8)
place(magic, sh, D + 5.0, 1.0, -0.35)
place(magic, reverse_swell(1.3, 98), D + 5.75, 1.3, 0.35)
place(magic, void_hum(3.4) * np.minimum(1, t_(3.4) / 0.3), D + 7.0, 1.5, 0.3)
place(magic, boom(2.2) * 0.7, D + 7.05, 1.0, 0.3)
for at, pan in [(7.5, 0.7), (7.9, 0.1), (8.3, 0.9), (8.8, 0.4), (9.2, 0.8)]:
    place(magic, whoosh(0.5, 150, 1200, rng.random() > 0.5), D + at, 0.7, pan)
    place(magic, zap(0.25) * 0.5, D + at + 0.1, 0.5, pan)

# ---------- E: portals open, up the stairs, out on deck, the beam, the monster ----------
place(magic, portal(1.6, 98), E + 0.0, 1.0, 0.4)                  # Kore's purple ring
for i, f in enumerate([880.0, 1108.7, 1318.5]):
    place(magic, chime_note(f), E + 0.05 + i * 0.06, 0.9, -0.4)     # Io's gold glyph
place(magic, portal(1.2, 147), E + 0.8, 1.0, -0.2)
place(magic, boom(1.5) * 0.6, E + 1.0, 1.0)
for k, at in enumerate(np.arange(1.55, 4.5, 0.27)):                # up the wooden stairs
    place(in_fol, footstep(200), E + at, 1.0, -0.3)
    place(in_fol, footstep(240), E + at + 0.13, 0.85, 0.3)
    if k % 2 == 0:
        place(in_fol, jingle(2), E + at + 0.13, 0.4, 0.35)
for k, at in enumerate(np.arange(4.6, 6.3, 0.3)):                  # out across the deck
    place(out_fol, footstep(320), E + at, 0.9, -0.3)
    place(out_fol, footstep(360), E + at + 0.15, 0.8, 0.3)
place(magic, reverse_swell(0.6, 196) * 0.8, E + 6.4, 1.0)           # they raise their hands
place(magic, beam(1.4, 420), E + 7.0, 1.0, -0.3)                    # Io's gold beam
place(magic, beam(1.4, 180), E + 7.05, 1.0, 0.3)                    # Kore's purple bolt
place(magic, starburst(2.2), E + 7.5, 1.0, 0.2)
place(magic, roar(2.5, 42), E + 7.9, 1.4)                          # the monster rises
place(amb, thunder(2.5, 0.3), E + 8.6, 0.5)

# ---------- F: the counterattack ----------
place(magic, beam(1.2, 440), F + 0.0, 0.8, -0.6)                   # Io's wand, gold streaks
for at, pan in [(0.3, 0.5), (0.6, 0.8), (0.9, 0.3)]:
    place(magic, boom(1.4) * 0.5, F + at, 0.7, pan)
place(magic, beam(1.0, 170), F + 2.0, 0.9, 0.2)                    # Kore's first bolt
place(magic, starburst(1.6) * 0.7, F + 2.4, 1.0, 0.5)
place(magic, beam(1.0, 160), F + 3.0, 0.9, 0.2)
place(magic, starburst(1.8), F + 3.45, 1.0, 0.5)
place(magic, reverse_swell(0.7, 73) * 0.9, F + 3.4, 1.0, 0.4)       # the black hole forms
place(magic, void_hum(7.0) * np.minimum(1, t_(7.0) / 0.4), F + 4.0, 1.4, 0.4)
for at, pan in [(4.5, 0.8), (4.9, 0.5), (5.3, 0.9), (5.6, 0.6)]:
    place(magic, boom(1.6) * 0.6, F + at, 0.7, pan)                  # fireballs on the mountain
place(amb, fire_crackle(5.0), F + 4.6, 0.6, 0.6)
place(magic, starburst(2.5) * 1.2, F + 6.0, 1.0, 0.4)
place(magic, reverse_swell(0.8, 65), F + 6.2, 1.2, 0.4)
place(magic, starburst(3.0) * 1.4, F + 7.0, 1.0, 0.3)               # the great starburst
place(magic, roar(2.0, 38) * 0.6, F + 7.5, 1.0, 0.5)                # the thing reels
place(magic, big_bell(146.8, 4.5), F + 8.8, 0.9, 0.2)               # Kore's toll to end

# ---------- music: a low D minor bed ----------
def pad(freqs, d):
    t = t_(d); x = 0
    for f in freqs:
        for dt in (-0.004, 0.0, 0.005):
            ph = np.cumsum(np.full(len(t), f * (1 + dt))) / SR
            x = x + ((ph % 1) * 2 - 1)
    x = lp(x, 900) / (len(freqs) * 3)
    return x * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 1.0)

chords = [(0.0, 5.0, [73.4, 146.8, 174.6, 220.0]),          # Dm
          (5.0, 5.3, [58.3, 116.5, 174.6, 233.1]),          # Bb
          (10.3, 5.3, [49.0, 98.0, 146.8, 233.1]),          # Gm
          (15.6, 5.9, [55.0, 110.0, 164.8, 277.2]),         # A
          (21.5, 6.74, [73.4, 146.8, 220.0, 293.7, 349.2]), # Dm
          (28.24, 5.0, [58.3, 116.5, 174.6, 293.7]),        # Bb
          (33.24, 5.0, [65.4, 130.8, 196.0, 329.6]),        # C
          (38.24, 10.0, [73.4, 146.8, 220.0, 293.7, 349.2, 440.0])]  # Dm
for at, d, fr in chords:
    place(music, pad(fr, d + 0.8), at, 1.0)
lvl = np.interp(tt, [0, 3, 5, 10, 15.6, 21.5, 28.2, 35, 38.2, 46, DUR], [0.25, 0.4, 0.3, 0.3, 0.4, 0.5, 0.5, 0.55, 0.65, 0.7, 0])
music *= lvl[:, None]
for b, f in [(0, 587.3), (0.5, 698.5), (1.0, 880.0), (1.5, 830.6), (2.0, 698.5), (2.75, 587.3), (3.5, 554.4), (4.25, 587.3)]:
    place(music, chime_note(f * 2, 1.6) * 0.8, D + 5.6 + b * 0.95, 1.0, 0.15)
for b, f in [(0, 587.3), (0.5, 880.0), (1.0, 1174.7), (2.0, 1108.7), (3.0, 1174.7)]:   # the tune comes back at the toll
    place(music, chime_note(f, 2.0), F + 7.4 + b * 0.7, 1.0, -0.1)

# ---------- mix ----------
out_fol = reverb(out_fol, 1.2, 0.18, 6000)
in_fol = reverb(in_fol, 0.7, 0.30, 5000)
magic = reverb(magic, 2.4, 0.35, 7000)
music = reverb(music, 3.0, 0.40, 5000)
mix = amb * 0.9 + out_fol + in_fol + magic + music * 0.9
mix = hp(mix, 25)
mix *= np.interp(tt, [0, 0.6, DUR - 1.1, DUR - 0.05], [0, 1, 1, 0])[:, None]
mix /= np.percentile(np.abs(mix), 99.95) + 1e-9
mix = np.tanh(mix * 1.1) * 0.78
wavfile.write('/home/claude/work/sound3.wav', SR, (mix * 32767).astype(np.int16))
print('done', round(float(np.abs(mix).max()), 3))
