#!/usr/bin/env python3
"""
Compose a beat-locked, cinema-editorial 208.0s (90 BPM, 78 bars) stereo ambient soundtrack
plus restrained tactile micro-SFX synced to exact Remotion scene transitions.
Output: video_studio/public/audio/soundtrack.wav (48 kHz stereo, LUFS-normalized).
"""

from __future__ import annotations

import math
import subprocess
import tempfile
from pathlib import Path
from typing import List, Tuple

import numpy as np
from scipy import signal
from scipy.io import wavfile

VS_ROOT = Path(__file__).resolve().parent.parent
OUT_WAV = VS_ROOT / "public" / "audio" / "soundtrack.wav"

SR = 48000
FPS = 30
BPM = 90.0
BEAT_SEC = 60.0 / BPM       # 0.6666667 s (20 frames)
BAR_SEC = BEAT_SEC * 4.0    # 2.6666667 s (80 frames)
TOTAL_FRAMES = 6240         # 208.0 s = 78 bars
TOTAL_SEC = TOTAL_FRAMES / FPS
N_SAMPLES = int(round(TOTAL_SEC * SR))


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def add_stereo(buf: np.ndarray, start_sec: float, mono: np.ndarray, pan: float = 0.0, gain: float = 1.0) -> None:
    idx0 = int(round(start_sec * SR))
    if idx0 >= N_SAMPLES:
        return
    idx1 = min(N_SAMPLES, idx0 + len(mono))
    if idx1 <= 0:
        return
    src0 = max(0, -idx0)
    dst0 = max(0, idx0)
    length = idx1 - dst0
    seg = mono[src0:src0 + length] * gain
    # Equal-power stereo pan (-1..+1)
    angle = (pan + 1.0) * 0.25 * math.pi
    buf[dst0:dst0 + length, 0] += seg * math.cos(angle)
    buf[dst0:dst0 + length, 1] += seg * math.sin(angle)


def synth_felt_piano(freq: float, dur: float, vel: float = 0.7) -> np.ndarray:
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    att = np.minimum(1.0, t / 0.016)
    body = np.exp(-t * 1.45) * 0.72 + np.exp(-t * 4.8) * 0.28
    # Soft damped hammer click
    hammer_t = np.exp(-t * 180.0)
    sig = (
        1.00 * np.sin(2.0 * math.pi * freq * t) * np.exp(-t * 0.4)
        + 0.34 * np.sin(2.0 * math.pi * freq * 2.001 * t) * np.exp(-t * 1.6)
        + 0.14 * np.sin(2.0 * math.pi * freq * 3.003 * t) * np.exp(-t * 3.2)
        + 0.05 * np.sin(2.0 * math.pi * freq * 4.005 * t) * np.exp(-t * 5.0)
        + 0.04 * hammer_t * np.sin(2.0 * math.pi * min(1600.0, freq * 2.5) * t)
    )
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.12))
    sig = sig * att * body * rel * vel
    sos = signal.butter(2, 1650.0, btype="low", fs=SR, output="sos")
    return signal.sosfilt(sos, sig)


def synth_pluck(freq: float, dur: float, vel: float = 0.55) -> np.ndarray:
    """Karplus-Strong damped warm acoustic/marimba pluck."""
    n = int(round(dur * SR))
    delay = max(2, int(round(SR / freq)))
    rng = np.random.default_rng(int(freq * 100) & 0xFFFF)
    noise = rng.uniform(-1.0, 1.0, delay)
    # Soft lowpass on initial excitation
    noise = signal.lfilter([0.35, 0.35, 0.3], [1.0], noise)
    out = np.zeros(n, dtype=np.float64)
    out[:delay] = noise
    damp = 0.9945
    for i in range(delay, n):
        out[i] = damp * 0.5 * (out[i - delay] + out[i - delay + 1 if (i - delay + 1) < i else i - delay])
    t = np.arange(n, dtype=np.float64) / SR
    env = np.minimum(1.0, t / 0.005) * np.exp(-t * 2.2) * np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.05))
    sos = signal.butter(2, 2200.0, btype="low", fs=SR, output="sos")
    return signal.sosfilt(sos, out * env) * vel * 0.85


def synth_pad_chord(freqs: List[float], dur: float, amp: float = 0.14) -> np.ndarray:
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    fade_in = np.minimum(1.0, t / 0.85)
    fade_out = np.minimum(1.0, np.maximum(0.0, (dur - t) / 1.05))
    swell = 0.82 + 0.18 * np.sin(2.0 * math.pi * 0.18 * t)
    sig = np.zeros(n, dtype=np.float64)
    for idx, f in enumerate(freqs):
        # Gentle detuned chorus pair
        ph = idx * 0.7
        sig += 0.55 * np.sin(2.0 * math.pi * f * 0.9985 * t + ph)
        sig += 0.55 * np.sin(2.0 * math.pi * f * 1.0015 * t + ph * 1.3)
        sig += 0.14 * np.sin(2.0 * math.pi * f * 2.0 * t)
    sos = signal.butter(2, 720.0, btype="low", fs=SR, output="sos")
    return signal.sosfilt(sos, sig / max(1, len(freqs))) * fade_in * fade_out * swell * amp


def synth_soft_kick() -> np.ndarray:
    dur = 0.24
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    f = 38.0 + 38.0 * np.exp(-t * 36.0)
    phase = 2.0 * math.pi * np.cumsum(f) / SR
    env = np.minimum(1.0, t / 0.006) * np.exp(-t * 14.0)
    sos = signal.butter(2, 165.0, btype="low", fs=SR, output="sos")
    return signal.sosfilt(sos, np.sin(phase) * env) * 0.42


def synth_soft_brush() -> np.ndarray:
    dur = 0.065
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(42)
    noise = rng.standard_normal(n)
    sos = signal.butter(2, [2400.0, 6500.0], btype="bandpass", fs=SR, output="sos")
    filt = signal.sosfilt(sos, noise)
    env = np.minimum(1.0, t / 0.004) * np.exp(-t * 68.0)
    return filt * env * 0.08


def synth_whoosh(dur: float = 0.36) -> np.ndarray:
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    rng = np.random.default_rng(108)
    # Pink-ish noise via simple 1-pole rolloff
    white = rng.standard_normal(n)
    pink = signal.lfilter([0.08], [1.0, -0.92], white)
    sos = signal.butter(2, [260.0, 1450.0], btype="bandpass", fs=SR, output="sos")
    band = signal.sosfilt(sos, pink)
    env = np.sin(math.pi * (t / dur)) ** 2.2
    return band * env * 0.24


def synth_click() -> np.ndarray:
    dur = 0.055
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = 0.65 * np.sin(2.0 * math.pi * 1080.0 * t) + 0.35 * np.sin(2.0 * math.pi * 2160.0 * t)
    env = np.minimum(1.0, t / 0.002) * np.exp(-t * 78.0)
    return sig * env * 0.14


def synth_chime() -> np.ndarray:
    dur = 1.65
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    # D5 (74), A5 (81), F#6 (90)
    sig = np.zeros(n, dtype=np.float64)
    for idx, m in enumerate([74, 81, 90]):
        dt = np.maximum(0.0, t - idx * 0.045)
        mask = (t >= idx * 0.045).astype(np.float64)
        f = midi_to_hz(m)
        env = np.minimum(1.0, dt / 0.012) * np.exp(-dt * (2.1 + idx * 0.35))
        sig += mask * np.sin(2.0 * math.pi * f * dt) * env * (0.42 - idx * 0.08)
    return sig * 0.26


def apply_stereo_reverb(stereo: np.ndarray, wet: float = 0.26) -> np.ndarray:
    """Fast damped multi-tap early+late stereo hall reverb using vectorized comb lines."""
    out = stereo.copy()
    taps_l = [(0.029, 0.32), (0.043, 0.26), (0.067, 0.22), (0.103, 0.17), (0.149, 0.13), (0.211, 0.10), (0.293, 0.07)]
    taps_r = [(0.031, 0.31), (0.047, 0.25), (0.071, 0.21), (0.109, 0.16), (0.157, 0.13), (0.223, 0.09), (0.307, 0.07)]
    wet_buf = np.zeros_like(stereo)
    for d_sec, g in taps_l:
        d = int(round(d_sec * SR))
        wet_buf[d:, 0] += stereo[:-d, 0] * g
        wet_buf[d:, 1] += stereo[:-d, 0] * (g * 0.35)
    for d_sec, g in taps_r:
        d = int(round(d_sec * SR))
        wet_buf[d:, 1] += stereo[:-d, 1] * g
        wet_buf[d:, 0] += stereo[:-d, 1] * (g * 0.35)
    # Second diffuse pass + warm LP rolloff
    wet_2 = np.zeros_like(wet_buf)
    for d_sec, g in [(0.37, 0.28), (0.53, 0.18), (0.71, 0.11)]:
        d = int(round(d_sec * SR))
        wet_2[d:, 0] += wet_buf[:-d, 1] * g
        wet_2[d:, 1] += wet_buf[:-d, 0] * g
    sos = signal.butter(2, 2600.0, btype="low", fs=SR, output="sos")
    wet_total = signal.sosfilt(sos, wet_buf + wet_2, axis=0)
    return out * (1.0 - wet * 0.35) + wet_total * wet


def main() -> None:
    rng = np.random.default_rng(2026)
    music = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    sfx = np.zeros((N_SAMPLES, 2), dtype=np.float64)

    # D Major / B Minor editorial chord cycle (root, 3rd, 5th, 7th, 9th/color)
    chords = [
        # Dmaj9: D3, A3, E4, F#4, C#5
        ([50, 57, 64, 66, 73], [62, 66, 69, 73, 76, 81]),
        # Bm9: B2, F#3, C#4, D4, A4
        ([47, 54, 61, 62, 69], [59, 62, 66, 69, 73, 78]),
        # Gmaj7(#11): G2, D3, B3, F#4, C#5
        ([43, 50, 59, 66, 73], [55, 59, 62, 66, 73, 74]),
        # A6sus4 -> A6: A2, E3, D4, F#4, C#5
        ([45, 52, 62, 66, 73], [57, 61, 64, 66, 69, 76]),
    ]

    kick = synth_soft_kick()
    brush = synth_soft_brush()

    print("Synthesizing 78 bars of Editorial Ambient Score (90 BPM)...")
    for bar in range(78):
        t_bar = bar * BAR_SEC
        chord_idx = (bar // 2) % 4
        voicing, arp_pool = chords[chord_idx]

        # Section energy profile synced to visual chapters:
        # Bars 0-8: Act 1 Intro & Arch (warm sparse felt piano + pad)
        # Bars 9-24: Act 2 Rasterizer + 360 Turntable + 7 Modes (arpeggio + soft pulse)
        # Bars 25-38: Act 3 Numerical & Shading Ablations (analytical pluck + soft pulse)
        # Bars 39-41: Scene 4A Thesis Interlude (drop pulse, warm resonant swell!)
        # Bars 42-60: Act 4 Showdown + Analytics + Apollo CAD (full harmonic lift)
        # Bars 61-74: Act 5 Studio 2.0 Live Showcase (smooth editorial groove)
        # Bars 75-77: Closing resolution tail

        is_intro = bar < 9
        is_pause = 39 <= bar <= 41
        is_outro = bar >= 75
        has_pulse = (not is_intro) and (not is_pause) and (not is_outro)
        has_arp = (bar >= 6) and (not is_pause) and (not is_outro)

        # Pad chord on every 2 bars (or bar 39 swell, bar 75 outro tail)
        if bar % 2 == 0 or bar == 39 or bar == 75:
            pad_dur = BAR_SEC * (3.1 if bar == 75 else 2.2)
            pad_amp = 0.14 if is_intro else (0.18 if not is_pause else 0.21)
            pad_wave = synth_pad_chord([midi_to_hz(m) for m in voicing[:4]], pad_dur, amp=pad_amp)
            add_stereo(music, t_bar, pad_wave, pan=-0.12 if (bar % 4 == 0) else 0.12, gain=1.0)

        # Felt piano chord hits on beat 0 (and beat 2.5 gently in higher-lift sections)
        if bar % 2 == 0 or bar in (39, 42, 61, 75):
            vel = 0.42 if is_intro else (0.50 if bar >= 42 else 0.45)
            for idx, m in enumerate(voicing):
                jitter = float(rng.uniform(-0.005, 0.007)) + idx * 0.018
                note = synth_felt_piano(midi_to_hz(m), BAR_SEC * 1.9, vel=vel * (0.95 if idx > 0 else 1.0))
                pan = -0.35 + (idx / max(1, len(voicing) - 1)) * 0.70
                add_stereo(music, max(0.0, t_bar + jitter), note, pan=pan, gain=0.22)

        # Arpeggio motif (Karplus-Strong damped pluck) on 8th notes
        if has_arp:
            pattern = [0, 2, 4, 3, 1, 4, 5, 3]
            for step, p_idx in enumerate(pattern):
                if is_intro and step % 2 == 1:
                    continue
                t_note = t_bar + step * (BEAT_SEC * 0.5) + float(rng.uniform(-0.004, 0.004))
                midi_note = arp_pool[p_idx % len(arp_pool)]
                p_vel = 0.36 if bar < 42 else 0.45
                if step in (0, 3, 6):
                    p_vel *= 1.15
                plk = synth_pluck(midi_to_hz(midi_note), BEAT_SEC * 1.4, vel=p_vel)
                pan = -0.32 if step % 2 == 0 else 0.32
                add_stereo(music, t_note, plk, pan=pan, gain=0.20)

        # Gentle muted kick & brush groove
        if has_pulse:
            # Beat 1 & soft Beat 3
            add_stereo(music, t_bar, kick, pan=0.0, gain=0.58)
            add_stereo(music, t_bar + BEAT_SEC * 2.5, kick, pan=0.0, gain=0.38)
            for off_beat in (0.5, 1.5, 2.5, 3.5):
                add_stereo(music, t_bar + off_beat * BEAT_SEC, brush, pan=0.18 if off_beat < 2 else -0.18, gain=0.72)

    # Apply spacious stereo hall reverb to music bed
    music_wet = apply_stereo_reverb(music, wet=0.28)

    # Tactile frame-synced micro-SFX
    whoosh = synth_whoosh(0.36)
    click = synth_click()
    chime = synth_chime()

    transition_frames = [300, 720, 1080, 1520, 2000, 2480, 3120, 3320, 3880, 4440, 4880, 5880]
    for f in transition_frames:
        add_stereo(sfx, max(0.0, f / FPS - 0.14), whoosh, pan=0.0, gain=0.45)

    # 7-mode scan steps in Scene05 (1520..2000: 7 steps)
    for k in range(1, 7):
        f_step = 1520 + int(round(k * (480 / 7.0)))
        add_stereo(sfx, f_step / FPS, click, pan=0.2, gain=0.42)

    # Sweep steps in Scene06 (2160, 2320) & Scene07 (2693, 2906)
    for f_step in (2160, 2320, 2693, 2906):
        add_stereo(sfx, f_step / FPS - 0.10, whoosh, pan=-0.15, gain=0.32)

    # Harmonic chime on major discoveries & live showcase
    for f_chime in (3320, 3960, 4240, 4880, 5910):
        add_stereo(sfx, f_chime / FPS, chime, pan=0.0, gain=0.55)

    # Combine & master
    mix = music_wet * 0.85 + sfx * 0.55

    # Smooth 0.35s fade-in and 3.0s fade-out tail
    fi_n = int(0.35 * SR)
    fo_n = int(3.0 * SR)
    mix[:fi_n] *= np.linspace(0.0, 1.0, fi_n)[:, None]
    mix[-fo_n:] *= np.linspace(1.0, 0.0, fo_n)[:, None]

    # Soft limiter peak safety before ffmpeg loudnorm
    peak = float(np.max(np.abs(mix)))
    if peak > 0.92:
        mix = mix * (0.92 / peak)

    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="tr_audio_") as td:
        raw_wav = Path(td) / "raw.wav"
        pcm16 = np.clip(mix * 32767.0, -32767.0, 32767.0).astype(np.int16)
        wavfile.write(str(raw_wav), SR, pcm16)
        subprocess.run(
            [
                "ffmpeg", "-y",
                "-i", str(raw_wav),
                "-af", "loudnorm=I=-16:TP=-1.5:LRA=9",
                "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
                str(OUT_WAV),
            ],
            check=True,
            capture_output=True,
        )
    print(f"Generated & mastered editorial score: {OUT_WAV}")


if __name__ == "__main__":
    main()
