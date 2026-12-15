import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { V2_COLORS } from '../design/tokens';
import { EASE_OUT_EXPO } from '../lib/beat';

export interface ShotShellProps {
  dur: number;
  theme?: 'dark' | 'paper';
  pushEnd?: number;
  fadeInFrames?: number;
  fadeOutFrames?: number;
  children: React.ReactNode;
}

export const ShotShell: React.FC<ShotShellProps> = ({
  dur,
  theme = 'dark',
  pushEnd = 1.03,
  fadeInFrames = 10,
  fadeOutFrames = 8,
  children,
}) => {
  const frame = useCurrentFrame();
  const bg = theme === 'dark' ? V2_COLORS.void : V2_COLORS.paper;

  const fadeIn =
    fadeInFrames > 0
      ? interpolate(frame, [0, fadeInFrames], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: EASE_OUT_EXPO,
        })
      : 1;
  const fadeOut =
    fadeOutFrames > 0
      ? interpolate(frame, [dur - fadeOutFrames, dur], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: EASE_OUT_EXPO,
        })
      : 1;

  const opacity = Math.min(fadeIn, fadeOut);
  const scale = interpolate(frame, [0, dur], [1.0, pushEnd], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ backgroundColor: bg, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};
