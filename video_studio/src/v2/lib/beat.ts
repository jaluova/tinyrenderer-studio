import { Easing, interpolate, spring } from 'remotion';

export const FPS = 30;
export const BPM = 90;
export const BEAT = 20; // frames per beat (2/3 s)
export const BAR = 80;  // frames per 4/4 bar (2.667 s)

export const beats = (n: number): number => Math.round(n * BEAT);
export const bars = (n: number): number => Math.round(n * BAR);

export const EASE_OUT_EXPO = Easing.bezier(0.16, 1, 0.3, 1);

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export const crispSpring = (frame: number, delay = 0, durationInFrames?: number) =>
  spring({
    frame: Math.max(0, frame - delay),
    fps: FPS,
    config: { damping: 200 },
    ...(durationInFrames ? { durationInFrames } : {}),
  });

export const easeProgress = (frame: number, start: number, end: number): number =>
  interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
