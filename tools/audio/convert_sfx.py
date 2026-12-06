"""Convert the generated sound effects (ComfyUI, WAV 48 kHz mono) into the game's MP3 files.

Usage: python tools/audio/convert_sfx.py <SFX folder>
  e.g. python tools/audio/convert_sfx.py I:/AI/ComfyUI/output/audio/OneMoreStone_SFX

- One shots: level matched (loudest 50 ms window to TARGET_SHOT dBFS, peak at most PEAK_MAX), so all variants of a
  sound are about equally loud; the mix between different sounds is set in src/audio/sfx.ts.
- Loops: leading silence cut, whole-file RMS to TARGET_LOOP, end crossfaded into the start (equal power, XFADE s)
  so the loop has no seam. Prints each loop's length for src/audio/sfx.ts.
- Writes public/audio/sfx/<name>.mp3 (libmp3lame, mono).
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

SHOTS = ['pick_hit', 'rock_crack', 'stone_to_pile', 'stone_pickup', 'stone_place', 'milestone', 'step_grass',
         'step_dirt', 'buy_coins']  # first test (SOUNDS.md "Für einen ersten Test reicht")
LOOPS = ['leaves_rustle']  # wind_soft out (user 06.12.)
TARGET_SHOT = -18.0  # dBFS, TESTWERT
TARGET_LOOP = -20.0  # dBFS, TESTWERT
PEAK_MAX = -1.0  # dBFS
XFADE = 1.5  # s, TESTWERT
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'audio', 'sfx')


def db(x):
    return 10 ** (x / 20)


def read(path):
    with wave.open(path) as w:
        assert w.getsampwidth() == 2 and w.getnchannels() == 1, path
        return np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64) / 32768, w.getframerate()


def gain_to(a, rms_target, rms):
    g = db(rms_target) / max(rms, 1e-9)
    return min(g, db(PEAK_MAX) / max(np.abs(a).max(), 1e-9))


def shot(a, sr):
    win = int(sr * 0.05)
    loud = max(np.sqrt(np.mean(a[i:i + win] ** 2)) for i in range(0, max(1, len(a) - win), win // 4))
    return a * gain_to(a, TARGET_SHOT, loud)


def loop(a, sr):
    peak = np.abs(a).max()
    lead = int(np.argmax(np.abs(a) > peak * 0.05))
    b = a[lead:]
    f = int(sr * XFADE)
    t = np.linspace(0, np.pi / 2, f)
    out = b[:-f].copy()
    out[:f] = b[:f] * np.sin(t) + b[-f:] * np.cos(t)
    return out * gain_to(out, TARGET_LOOP, np.sqrt(np.mean(out ** 2)))


def write_mp3(a, sr, name, kbps):
    fd, tmp = tempfile.mkstemp(suffix='.wav')
    os.close(fd)
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', f'{kbps}k',
                    os.path.join(OUT, name + '.mp3')], check=True)
    os.remove(tmp)


def main(src):
    os.makedirs(OUT, exist_ok=True)
    files = {f[:-4]: os.path.join(d, f) for d, _, fs in os.walk(src) for f in fs if f.endswith('.wav')}
    for name in sorted(files):
        base = name.rsplit('_', 1)[0] if name[-3:-2] == '_' and name[-2:].isdigit() else name
        if base in SHOTS:
            a, sr = read(files[name])
            write_mp3(shot(a, sr), sr, name, 96)
            print('shot', name)
        elif base in LOOPS:
            a, sr = read(files[name])
            out = loop(a, sr)
            write_mp3(out, sr, name, 112)
            print(f'loop {name}: {len(out)} samples = {len(out) / sr:.6f} s')


if __name__ == '__main__':
    main(sys.argv[1])
