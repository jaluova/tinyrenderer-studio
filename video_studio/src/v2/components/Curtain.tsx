import React from 'react';
import { Img, staticFile } from 'remotion';
import { V2_COLORS, V2_FONTS } from '../design/tokens';

export interface CurtainProps {
  leftImg: string;
  rightImg: string;
  progress: number; // 0..1 position of vertical divider from left
  width: number;
  height: number;
  leftLabel?: string;
  rightLabel?: string;
  leftColor?: string;
  rightColor?: string;
}

const resolveSrc = (s: string) => (s.startsWith('media/') ? staticFile(s) : s);

export const Curtain: React.FC<CurtainProps> = ({
  leftImg,
  rightImg,
  progress,
  width,
  height,
  leftLabel,
  rightLabel,
  leftColor = V2_COLORS.ink,
  rightColor = V2_COLORS.teal,
}) => {
  const clamped = Math.max(0, Math.min(1, progress));
  const pct = clamped * 100;

  return (
    <div style={{ position: 'relative', width, height }}>
      <div
        style={{
          position: 'relative',
          width,
          height,
          overflow: 'hidden',
          backgroundColor: V2_COLORS.void,
        }}
      >
        {/* Right image underneath */}
        <Img
          src={resolveSrc(rightImg)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
          }}
        />

        {/* Left image clipped from left up to progress */}
        <Img
          src={resolveSrc(leftImg)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
            clipPath: `inset(0 ${(100 - pct).toFixed(3)}% 0 0)`,
          }}
        />

        {/* Crisp vertical divider line + plain circle handle (no glow) */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${pct.toFixed(3)}%`,
            width: 2,
            marginLeft: -1,
            backgroundColor: V2_COLORS.ink,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: 22,
              height: 22,
              marginLeft: -11,
              marginTop: -11,
              borderRadius: '50%',
              backgroundColor: V2_COLORS.void,
              border: `2px solid ${V2_COLORS.ink}`,
            }}
          />
        </div>
      </div>

      {/* Minimal unboxed labels placed cleanly just above corners so divider never crosses text */}
      {leftLabel && (
        <div
          style={{
            position: 'absolute',
            top: -26,
            left: 2,
            fontFamily: V2_FONTS.MONO,
            fontSize: 13.5,
            letterSpacing: '0.06em',
            color: leftColor,
            whiteSpace: 'nowrap',
          }}
        >
          {leftLabel}
        </div>
      )}
      {rightLabel && (
        <div
          style={{
            position: 'absolute',
            top: -26,
            right: 2,
            fontFamily: V2_FONTS.MONO,
            fontSize: 13.5,
            letterSpacing: '0.06em',
            color: rightColor,
            whiteSpace: 'nowrap',
          }}
        >
          {rightLabel}
        </div>
      )}
    </div>
  );
};
