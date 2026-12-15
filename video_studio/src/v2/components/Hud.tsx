import React from 'react';
import { useCurrentFrame } from 'remotion';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

export interface HudProps {
  levelText: string;
  cpuMsText: string;
  theme?: 'dark' | 'paper';
  delay?: number;
}

export const Hud: React.FC<HudProps> = ({
  levelText,
  cpuMsText,
  theme = 'dark',
  delay = 0,
}) => {
  const frame = useCurrentFrame();
  const enter = crispSpring(frame, delay);
  const yShift = (1 - enter) * -10;
  const color = theme === 'dark' ? V2_COLORS.muted : V2_COLORS.paperMuted;

  return (
    <div
      style={{
        position: 'absolute',
        top: 40,
        left: 64,
        right: 64,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontFamily: V2_FONTS.MONO,
        fontSize: 14,
        letterSpacing: '0.08em',
        color,
        opacity: enter,
        transform: `translateY(${yShift}px)`,
        pointerEvents: 'none',
        zIndex: 20,
      }}
    >
      <span>{levelText}</span>
      <span style={{ fontVariantNumeric: 'tabular-nums' }}>{cpuMsText}</span>
    </div>
  );
};
