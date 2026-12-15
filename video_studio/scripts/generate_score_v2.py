#!/usr/bin/env python3
"""
Compose the 208.0s (90 BPM, 78 bars) editorial ambient score for TinyRenderer Demo v2,
driving all SFX cues and pulse rests directly from video_studio/src/v2/timeline.json.

Modes:
  default       -> public/audio/soundtrack_v2.wav (instrumental + beat-synced SFX)
  --with-tts    -> public/audio/soundtrack_v2_voiced.wav (voiceover + sidechain-ducked score + SFX)
"""

from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import List

import numpy as np
from scipy import signal
from scipy.io import wavfile

VS_ROOT = Path(__file__).resolve().parent.parent
TIMELINE_JSON = VS_ROOT / "src" / "v2" / "timeline.json"
TTS_MANIFEST = VS_ROOT / "public" / "audio" / "tts" / "tts_manifest.json"
OUT_WAV = VS_ROOT / "public" / "audio" / "soundtrack_v2.wav"
OUT_VOICED_WAV = VS_ROOT / "public" / "audio" / "soundtrack_v2_voiced.wav"

SR = 48000
FPS = 30
BPM = 90.0
BEAT_SEC = 60.0 / BPM       # 0.6666667 s (20 frames)
BAR_SEC = BEAT_SEC * 4.0    # 2.6666667 s (80 frames)


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def add_stereo(buf: np.ndarray, start_sec: float, mono: np.ndarray, pan: float = 0.0, gain: float = 1.0) -> None:
    n_total = len(buf)
    idx0 = int(round(start_sec * SR))
    if idx0 >= n_total:
        return
    idx1 = min(n_total, idx0 + len(mono))
    if idx1 <= 0:
        return
    src0 = max(0, -idx0)
    dst0 = max(0, idx0)
    length = idx1 - dst0
    seg = mono[src0:src0 + length] * gain
    angle = (pan + 1.0) * 0.25 * math.pi
    buf[dst0:dst0 + length, 0] += seg * math.cos(angle)
    buf[dst0:dst0 + length, 1] += seg * math.sin(angle)


def synth_felt_piano(freq: float, dur: float, vel: float = 0.7) -> np.ndarray:
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    att = np.minimum(1.0, t / 0.016)
    body = np.exp(-t * 1.45) * 0.72 + np.exp(-t * 4.8) * 0.28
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
    n = int(round(dur * SR))
    delay = max(2, int(round(SR / freq)))
    rng = np.random.default_rng(int(freq * 100) & 0xFFFF)
    noise = rng.uniform(-1.0, 1.0, delay)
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
        ph = idx * 0.7
        sig += 0.55 * np.sin(2.0 * math.pi * f * 0.9985 * t + ph)
        sig += 0.55 * np.sin(2.0 * math.pi * f * 1.0015 * t + ph * 1.3)
        sig += 0.14 * np.sin(2.0 * math.pi * f * 2.0 * t)
    sos = signal.butter(2, 720.0, btype="low", fs=SR, output="sos")
    return signal.sosfilt(sos, sig / max(1, len(freqs))) * fade_in * fade_out * swell * amp


def synth_soft_kick(amp: float = 0.42) -> np.ndarray:
    dur = 0.24
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float64) / SR
    f = 38.0 + 38.0 * np.exp(-t * 36.0)
    phase = 2.0 * math.pi * np.cumsum(f) / SR
    env = np.minimum(1.0, t / 0.006) * np.exp(-t * 14.0)
    sos = signal.butter(2, 165.0, btype="low", fs=SR, output="sos")
    return signal.sosfilt(sos, np.sin(phase) * env) * amp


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
    sig = np.zeros(n, dtype=np.float64)
    for idx, m in enumerate([74, 81, 90]):
        dt = np.maximum(0.0, t - idx * 0.045)
        mask = (t >= idx * 0.045).astype(np.float64)
        f = midi_to_hz(m)
        env = np.minimum(1.0, dt / 0.012) * np.exp(-dt * (2.1 + idx * 0.35))
        sig += mask * np.sin(2.0 * math.pi * f * dt) * env * (0.42 - idx * 0.08)
    return sig * 0.26


def apply_stereo_reverb(stereo: np.ndarray, wet: float = 0.26) -> np.ndarray:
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
    wet_2 = np.zeros_like(wet_buf)
    for d_sec, g in [(0.37, 0.28), (0.53, 0.18), (0.71, 0.11)]:
        d = int(round(d_sec * SR))
        wet_2[d:, 0] += wet_buf[:-d, 1] * g
        wet_2[d:, 1] += wet_buf[:-d, 0] * g
    sos = signal.butter(2, 2600.0, btype="low", fs=SR, output="sos")
    wet_total = signal.sosfilt(sos, wet_buf + wet_2, axis=0)
    return out * (1.0 - wet * 0.35) + wet_total * wet


def build_voice_and_duck(shots: list, ffmpeg_bin: str, n_samples: int) -> tuple[np.ndarray, np.ndarray]:
    if not TTS_MANIFEST.exists():
        raise SystemExit(f"Missing TTS manifest for --with-tts: {TTS_MANIFEST}")
    manifest = json.loads(TTS_MANIFEST.read_text(encoding="utf-8"))
    shot_map = {s["id"]: s for s in shots}
    voice = np.zeros((n_samples, 2), dtype=np.float64)
    active_mask = np.zeros(n_samples, dtype=np.float64)
    hp_sos = signal.butter(2, 80.0, btype="high", fs=SR, output="sos")

    with tempfile.TemporaryDirectory(prefix="tr_tts_dec_") as td:
        for cid, entry in manifest.get("cues", {}).items():
            sid = entry["shotId"]
            shot = shot_map[sid]
            mp3_path = VS_ROOT / "public" / entry["file"]
            wav_tmp = Path(td) / f"{cid}.wav"
            subprocess.run(
                [ffmpeg_bin, "-y", "-i", str(mp3_path), "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(wav_tmp)],
                check=True,
                capture_output=True,
            )
            _, pcm = wavfile.read(str(wav_tmp))
            mono = pcm.astype(np.float64) / 32768.0
            mono = signal.sosfilt(hp_sos, mono)
            rms = float(np.sqrt(np.mean(mono ** 2) + 1e-12))
            if rms > 1e-4:
                mono = mono * (0.14 / rms)
            mono = np.clip(mono, -0.88, 0.88)

            start_sec = (shot["from"] + entry["offsetFrame"]) / FPS
            add_stereo(voice, start_sec, mono, pan=0.0, gain=1.0)

            idx0 = max(0, int(round((start_sec - 0.10) * SR)))  # 100ms lookahead
            idx1 = min(n_samples, int(round(start_sec * SR)) + len(mono))
            if idx1 > idx0:
                active_mask[idx0:idx1] = 1.0

    # Smooth attack (120ms) & release (350ms) envelope -> duck from 0.85 down to 0.24 during speech
    env = np.zeros(n_samples, dtype=np.float64)
    att_a = 1.0 - math.exp(-1.0 / (0.12 * SR))
    rel_a = 1.0 - math.exp(-1.0 / (0.35 * SR))
    cur = 0.0
    for i in range(n_samples):
        tgt = active_mask[i]
        cur += (att_a if tgt > cur else rel_a) * (tgt - cur)
        env[i] = cur
    duck_curve = 0.85 - env * (0.85 - 0.24)
    return voice, duck_curve[:, None]


def main() -> None:
    parser = argparse.ArgumentParser(description="Synthesize score (+ optional sidechain-ducked TTS voiceover).")
    parser.add_argument("--with-tts", action="store_true", help="Mix synthesized TTS clips and duck background music.")
    args = parser.parse_args()

    timeline = json.loads(TIMELINE_JSON.read_text(encoding="utf-8"))
    shots = timeline["shots"]
    shot_map = {s["id"]: s for s in shots}
    total_frames = int(timeline["totalFrames"])
    total_bars = int(timeline["totalBars"])
    n_samples = int(round((total_frames / FPS) * SR))

    hook_bars = shot_map["hook"]["dur"] // 80
    arena_start_bar = round(shot_map["arena_intro"]["from"] / 80)
    outro_start_bar = round(shot_map["outro"]["from"] / 80)

    rng = np.random.default_rng(2026)
    music = np.zeros((n_samples, 2), dtype=np.float64)
    sfx = np.zeros((n_samples, 2), dtype=np.float64)

    chords = [
        ([50, 57, 64, 66, 73], [62, 66, 69, 73, 76, 81]),
        ([47, 54, 61, 62, 69], [59, 62, 66, 69, 73, 78]),
        ([43, 50, 59, 66, 73], [55, 59, 62, 66, 73, 74]),
        ([45, 52, 62, 66, 73], [57, 61, 64, 66, 69, 76]),
    ]

    kick = synth_soft_kick()
    stamp_thud = synth_soft_kick(amp=0.62)
    brush = synth_soft_brush()

    print(f"Synthesizing {total_bars}-bar ({total_frames / FPS:.1f}s) Editorial v2 Score driven by timeline.json...")
    for bar in range(total_bars):
        t_bar = bar * BAR_SEC
        chord_idx = (bar // 2) % 4
        voicing, arp_pool = chords[chord_idx]

        is_hook = bar < hook_bars
        is_arena_pause = bar == arena_start_bar
        is_outro = bar >= outro_start_bar

        has_pulse = (not is_hook) and (not is_arena_pause) and (not is_outro)
        has_arp = (bar >= 4) and (not is_arena_pause) and (not is_outro)

        if bar % 2 == 0 or bar == arena_start_bar or bar == outro_start_bar:
            pad_dur = BAR_SEC * (2.6 if bar == outro_start_bar else 2.2)
            pad_amp = 0.12 if is_hook else (0.20 if is_arena_pause else 0.17)
            pad_wave = synth_pad_chord([midi_to_hz(m) for m in voicing[:4]], pad_dur, amp=pad_amp)
            add_stereo(music, t_bar, pad_wave, pan=-0.12 if (bar % 4 == 0) else 0.12, gain=1.0)

        if bar % 2 == 0 or bar in (hook_bars, arena_start_bar, outro_start_bar):
            vel = 0.38 if is_hook else (0.50 if bar >= arena_start_bar else 0.45)
            for idx, m in enumerate(voicing):
                jitter = float(rng.uniform(-0.005, 0.007)) + idx * 0.018
                note = synth_felt_piano(midi_to_hz(m), BAR_SEC * 1.9, vel=vel * (0.95 if idx > 0 else 1.0))
                pan = -0.35 + (idx / max(1, len(voicing) - 1)) * 0.70
                add_stereo(music, max(0.0, t_bar + jitter), note, pan=pan, gain=0.22)

        if has_arp:
            pattern = [0, 2, 4, 3, 1, 4, 5, 3]
            for step, p_idx in enumerate(pattern):
                if is_hook and step % 2 == 1:
                    continue
                t_note = t_bar + step * (BEAT_SEC * 0.5) + float(rng.uniform(-0.004, 0.004))
                midi_note = arp_pool[p_idx % len(arp_pool)]
                p_vel = 0.36 if bar < arena_start_bar else 0.45
                if step in (0, 3, 6):
                    p_vel *= 1.15
                plk = synth_pluck(midi_to_hz(midi_note), BEAT_SEC * 1.4, vel=p_vel)
                pan = -0.32 if step % 2 == 0 else 0.32
                add_stereo(music, t_note, plk, pan=pan, gain=0.20)

        if has_pulse:
            add_stereo(music, t_bar, kick, pan=0.0, gain=0.58)
            add_stereo(music, t_bar + BEAT_SEC * 2.5, kick, pan=0.0, gain=0.38)
            for off_beat in (0.5, 1.5, 2.5, 3.5):
                add_stereo(music, t_bar + off_beat * BEAT_SEC, brush, pan=0.18 if off_beat < 2 else -0.18, gain=0.72)

    music_wet = apply_stereo_reverb(music, wet=0.28)

    whoosh = synth_whoosh(0.34)
    click = synth_click()
    chime = synth_chime()

    for s in shots:
        sf = s["from"]
        if sf > 0:
            add_stereo(sfx, max(0.0, sf / FPS - 0.14), whoosh, pan=0.0, gain=0.40)
        if s.get("level") is not None:
            add_stereo(sfx, sf / FPS, chime, pan=0.0, gain=0.44)
        if s.get("countdownAt") is not None:
            c0 = sf + s["countdownAt"]
            for b in range(3):
                add_stereo(sfx, (c0 + b * 20) / FPS, click, pan=0.15 if b % 2 == 0 else -0.15, gain=0.52)
        for tick_off in s.get("beatTicks", []):
            add_stereo(sfx, (sf + tick_off) / FPS, click, pan=0.0, gain=0.48)
        if s.get("stamp") and s.get("stampOffset") is not None:
            add_stereo(sfx, (sf + s["stampOffset"]) / FPS, stamp_thud, pan=0.0, gain=0.68)

    ffmpeg_bin = shutil.which("ffmpeg") or "ffmpeg"

    if args.with_tts:
        voice, duck = build_voice_and_duck(shots, ffmpeg_bin, n_samples)
        mix = voice * 1.0 + music_wet * duck * 0.72 + sfx * 0.42
        out_target = OUT_VOICED_WAV
    else:
        mix = music_wet * 0.85 + sfx * 0.58
        out_target = OUT_WAV

    fi_n = int(0.35 * SR)
    fo_n = int(3.0 * SR)
    mix[:fi_n] *= np.linspace(0.0, 1.0, fi_n)[:, None]
    mix[-fo_n:] *= np.linspace(1.0, 0.0, fo_n)[:, None]

    peak = float(np.max(np.abs(mix)))
    if peak > 0.92:
        mix = mix * (0.92 / peak)

    out_target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="tr_v2_audio_") as td:
        raw_wav = Path(td) / "raw.wav"
        pcm16 = np.clip(mix * 32767.0, -32767.0, 32767.0).astype(np.int16)
        wavfile.write(str(raw_wav), SR, pcm16)
        subprocess.run(
            [
                ffmpeg_bin, "-y",
                "-i", str(raw_wav),
                "-af", "loudnorm=I=-16:TP=-1.5:LRA=9",
                "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
                str(out_target),
            ],
            check=True,
            capture_output=True,
        )
    print(f"Generated & mastered: {out_target}")


if __name__ == "__main__":
    main()
