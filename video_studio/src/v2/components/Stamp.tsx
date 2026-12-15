import React from 'react';
import { useCurrentFrame } from 'remotion';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

export interface StampProps {
  text: string;
  startFrame: number;
  color?: string;
  rotateDeg?: number;
}

export const Stamp: React.FC<StampProps> = ({
  text,
  startFrame,
  color = V2_COLORS.warn,
  rotateDeg = -3,
}) => {
  const frame = useCurrentFrame();
  if (frame < startFrame) {
    return null;
  }

  const p = crispSpring(frame, startFrame);
  const scale = 1.24 - 0.24 * p;

  return (
    <div
      style={{
        display: 'inline-block',
        padding: '6px 14px',
        border: `2px solid ${color}`,
        borderRadius: 4,
        fontFamily: V2_FONTS.MONO,
        fontSize: 15,
        fontWeight: 700,
        letterSpacing: '0.1em',
        color,
        opacity: Math.min(1, p * 1.5),
        transform: `rotate(${rotateDeg}deg) scale(${scale})`,
        transformOrigin: 'center center',
        userSelect: 'none',
      }}
    >
      {text}
    </div>
  );
};
