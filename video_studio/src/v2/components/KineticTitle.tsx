import React from 'react';
import { useCurrentFrame } from 'remotion';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

export interface KineticTitleProps {
  text: string;
  startFrame?: number;
  staggerFrames?: number;
  fontSize?: number;
  color?: string;
  fontFamily?: string;
  fontWeight?: number;
  letterSpacing?: string;
  textShadow?: string;
}

export const KineticTitle: React.FC<KineticTitleProps> = ({
  text,
  startFrame = 0,
  staggerFrames = 2,
  fontSize = 96,
  color = V2_COLORS.ink,
  fontFamily = V2_FONTS.SERIF,
  fontWeight = 700,
  letterSpacing = '-0.02em',
  textShadow,
}) => {
  const frame = useCurrentFrame();
  const chars = Array.from(text);

  return (
    <div
      style={{
        display: 'inline-flex',
        flexWrap: 'nowrap',
        alignItems: 'baseline',
        fontFamily,
        fontSize,
        fontWeight,
        letterSpacing,
        color,
        lineHeight: 1.08,
        textShadow,
      }}
    >
      {chars.map((ch, idx) => {
        const p = crispSpring(frame, startFrame + idx * staggerFrames);
        const y = (1 - p) * 112;
        return (
          <span
            key={`${idx}-${ch}`}
            style={{
              display: 'inline-block',
              overflow: 'hidden',
              verticalAlign: 'bottom',
              paddingBottom: '0.06em',
            }}
          >
            <span
              style={{
                display: 'inline-block',
                transform: `translateY(${y}%)`,
                opacity: Math.min(1, p * 1.4),
                whiteSpace: ch === ' ' ? 'pre' : 'normal',
              }}
            >
              {ch}
            </span>
          </span>
        );
      })}
    </div>
  );
};
