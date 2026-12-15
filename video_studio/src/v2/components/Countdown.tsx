import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { BEAT, crispSpring, EASE_OUT_EXPO } from '../lib/beat';

export interface CountdownProps {
  startFrame: number;
  size?: number;
}

export const Countdown: React.FC<CountdownProps> = ({
  startFrame,
  size = 116,
}) => {
  const frame = useCurrentFrame();
  const totalDur = BEAT * 3; // 60 frames
  const local = frame - startFrame;
  if (local < 0 || local >= totalDur + 10) {
    return null;
  }

  const exitOpacity =
    local >= totalDur
      ? interpolate(local, [totalDur, totalDur + 10], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: EASE_OUT_EXPO,
        })
      : 1;

  const enterP = crispSpring(local, 0);
  const beatIdx = Math.min(2, Math.floor(local / BEAT));
  const beatLocal = local - beatIdx * BEAT;
  const digitNum = 3 - beatIdx;
  const digitPop = crispSpring(beatLocal, 0);

  const frac = Math.min(1, local / totalDur);
  const r = size * 0.4;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - frac);

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        opacity: enterP * exitOpacity,
        transform: `scale(${0.85 + 0.15 * enterP})`,
        pointerEvents: 'none',
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="rgba(7, 8, 11, 0.72)"
          stroke="rgba(236, 232, 223, 0.2)"
          strokeWidth={2.5}
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={V2_COLORS.warn}
          strokeWidth={3}
          strokeDasharray={`${circ}`}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${cx} ${cy})`}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: V2_FONTS.MONO,
          fontSize: Math.round(size * 0.34),
          fontWeight: 700,
          color: V2_COLORS.ink,
          transform: `scale(${0.75 + 0.25 * digitPop})`,
        }}
      >
        {digitNum}
      </div>
    </div>
  );
};
