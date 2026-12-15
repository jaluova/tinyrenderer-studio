import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { V2_COLORS, V2_FONTS, VIDEO_H, VIDEO_W } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';
import { KineticTitle } from './KineticTitle';

export interface LevelCardProps {
  level: number;
  title: string;
  totalLevels?: number;
}

export const LevelCard: React.FC<LevelCardProps> = ({
  level,
  title,
  totalLevels = 9,
}) => {
  const frame = useCurrentFrame();
  const levelCode = `LEVEL ${String(level).padStart(2, '0')} / ${String(totalLevels).padStart(2, '0')}`;

  // Hold centered f0..34, dock into top-left HUD f36..56
  const dock = crispSpring(frame, 36);
  const fadeOut = interpolate(frame, [44, 58], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  if (fadeOut <= 0.01) {
    return null;
  }

  const labelEnter = crispSpring(frame, 2);
  const x = interpolate(dock, [0, 1], [VIDEO_W / 2, 160]);
  const y = interpolate(dock, [0, 1], [VIDEO_H * 0.48, 48]);
  const scale = interpolate(dock, [0, 1], [1, 0.2]);

  const backdropOpacity =
    interpolate(dock, [0, 0.75], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) * fadeOut;

  const titleShadow =
    '0 4px 28px rgba(7, 8, 11, 0.96), 0 1px 6px rgba(0, 0, 0, 0.95)';

  return (
    <>
      {backdropOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(7, 8, 11, 0.88) 0%, rgba(7, 8, 11, 0.72) 48%, rgba(7, 8, 11, 0.36) 100%)',
            opacity: backdropOpacity,
            pointerEvents: 'none',
            zIndex: 24,
          }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: `translate(-50%, -50%) scale(${scale})`,
          transformOrigin: 'center center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity: fadeOut,
          pointerEvents: 'none',
          zIndex: 25,
        }}
      >
        <div
          style={{
            fontFamily: V2_FONTS.MONO,
            fontSize: 16,
            letterSpacing: '0.2em',
            color: V2_COLORS.teal,
            opacity: labelEnter,
            transform: `translateY(${(1 - labelEnter) * 10}px)`,
            marginBottom: 14,
            textShadow: titleShadow,
          }}
        >
          {levelCode}
        </div>
        <KineticTitle
          text={title}
          startFrame={6}
          staggerFrames={2}
          fontSize={72}
          color={V2_COLORS.ink}
          textShadow={titleShadow}
        />
      </div>
    </>
  );
};
