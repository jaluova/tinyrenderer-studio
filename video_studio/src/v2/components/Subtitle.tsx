import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { EASE_OUT_EXPO } from '../lib/beat';

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

export interface SubtitleProps {
  cues: SubtitleCue[];
  theme?: 'dark' | 'paper';
  bottom?: number;
}

export const Subtitle: React.FC<SubtitleProps> = ({
  cues,
  theme = 'dark',
  bottom = 50,
}) => {
  const frame = useCurrentFrame();
  const active = cues.find((c) => frame >= c.start && frame <= c.end);
  if (!active) {
    return null;
  }

  const enter = interpolate(frame, [active.start, active.start + 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const exit = interpolate(frame, [active.end - 10, active.end], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  const opacity = Math.min(enter, exit);
  const translateY = (1 - enter) * 8;

  const color = theme === 'dark' ? V2_COLORS.ink : V2_COLORS.paperInk;
  const textShadow =
    theme === 'dark'
      ? '0 2px 18px rgba(7, 8, 11, 1), 0 1px 4px rgba(0, 0, 0, 0.98)'
      : '0 2px 14px rgba(246, 244, 239, 0.96), 0 1px 2px rgba(246, 244, 239, 0.85)';

  return (
    <>
      {theme === 'dark' && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 155,
            background:
              'linear-gradient(to top, rgba(7, 8, 11, 0.92) 0%, rgba(7, 8, 11, 0.66) 46%, rgba(7, 8, 11, 0) 100%)',
            pointerEvents: 'none',
            zIndex: 28,
            opacity,
          }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          left: 96,
          right: 96,
          bottom,
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 30,
          opacity,
          transform: `translateY(${translateY}px)`,
        }}
      >
        <div
          style={{
            fontFamily: V2_FONTS.SANS,
            fontSize: 30,
            fontWeight: 500,
            letterSpacing: '0.015em',
            lineHeight: 1.35,
            color,
            textShadow,
            whiteSpace: 'nowrap',
          }}
        >
          {active.text}
        </div>
      </div>
    </>
  );
};
