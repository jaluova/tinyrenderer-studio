import React from 'react';
import { Img } from 'remotion';
import { COLORS, FONTS } from '../design/tokens';

interface SplitCurtainProps {
  leftSrc: string;
  rightSrc: string;
  leftLabel: string;
  rightLabel: string;
  split: number; // 0..1
  size?: number;
  theme?: 'paper' | 'dark';
  leftAccent?: string;
  rightAccent?: string;
  /** Normalized crop [0..1] for image rendering if zoomed, or loupe overlay */
  loupe?: {
    cx: number; // 0..1
    cy: number; // 0..1
    zoom: number;
    radius: number;
    posX: number; // inside box px
    posY: number;
    side: 'left' | 'right' | 'split';
  };
}

export const SplitCurtain: React.FC<SplitCurtainProps> = ({
  leftSrc,
  rightSrc,
  leftLabel,
  rightLabel,
  split,
  size = 640,
  theme = 'dark',
  leftAccent,
  rightAccent,
  loupe,
}) => {
  const isDark = theme === 'dark';
  const clamped = Math.max(0.05, Math.min(0.95, split));
  const pct = clamped * 100;
  const border = isDark ? COLORS.DARK_RULE : COLORS.RULE;
  const lColor = leftAccent || (isDark ? COLORS.DARK_CORAL : COLORS.CORAL);
  const rColor = rightAccent || (isDark ? COLORS.DARK_TEAL : COLORS.TEAL);

  const renderLoupeLayer = (src: string, clipRightPct: number, clipLeftPct: number) => {
    if (!loupe) return null;
    const bgSize = size * loupe.zoom;
    const bgPosX = loupe.radius - loupe.cx * bgSize;
    const bgPosY = loupe.radius - loupe.cy * bgSize;
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `url(${src})`,
          backgroundSize: `${bgSize}px ${bgSize}px`,
          backgroundPosition: `${bgPosX}px ${bgPosY}px`,
          backgroundRepeat: 'no-repeat',
          clipPath: `inset(0 ${clipRightPct}% 0 ${clipLeftPct}%)`,
        }}
      />
    );
  };

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        border: `1.5px solid ${border}`,
        borderRadius: 6,
        overflow: 'hidden',
        backgroundColor: '#0E1117',
        boxShadow: isDark ? '0 22px 60px rgba(0,0,0,0.45)' : '0 16px 40px rgba(17,24,39,0.12)',
      }}
    >
      {/* Right image full */}
      <Img
        src={rightSrc}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
      />
      {/* Left image clipped */}
      <Img
        src={leftSrc}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          clipPath: `inset(0 ${(100 - pct).toFixed(2)}% 0 0)`,
        }}
      />

      {/* Divider Hairline */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: `${pct.toFixed(2)}%`,
          width: 2,
          backgroundColor: '#F4F2EC',
          transform: 'translateX(-1px)',
          boxShadow: '0 0 12px rgba(0,0,0,0.55)',
          zIndex: 4,
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: 34,
            height: 34,
            borderRadius: '50%',
            backgroundColor: 'rgba(14, 17, 23, 0.90)',
            border: '1.5px solid #F4F2EC',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#F4F2EC',
            fontFamily: FONTS.MONO,
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          ⇆
        </div>
      </div>

      {/* Labels */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          padding: '6px 12px',
          backgroundColor: 'rgba(14, 17, 23, 0.84)',
          border: `1px solid ${lColor}`,
          borderRadius: 4,
          color: '#F4F2EC',
          fontSize: 15,
          fontWeight: 600,
          zIndex: 5,
        }}
      >
        <span style={{ color: lColor, fontFamily: FONTS.MONO, marginRight: 6 }}>A</span>
        {leftLabel}
      </div>
      <div
        style={{
          position: 'absolute',
          top: 16,
          right: 16,
          padding: '6px 12px',
          backgroundColor: 'rgba(14, 17, 23, 0.84)',
          border: `1px solid ${rColor}`,
          borderRadius: 4,
          color: '#F4F2EC',
          fontSize: 15,
          fontWeight: 600,
          zIndex: 5,
        }}
      >
        <span style={{ color: rColor, fontFamily: FONTS.MONO, marginRight: 6 }}>B</span>
        {rightLabel}
      </div>

      {/* Optional Magnifying Loupe Lens */}
      {loupe && (
        <>
          {/* Source target crosshair */}
          <div
            style={{
              position: 'absolute',
              left: loupe.cx * size - 22,
              top: loupe.cy * size - 22,
              width: 44,
              height: 44,
              border: '1.5px dashed rgba(244, 242, 236, 0.85)',
              borderRadius: '50%',
              zIndex: 6,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: loupe.posX - loupe.radius,
              top: loupe.posY - loupe.radius,
              width: loupe.radius * 2,
              height: loupe.radius * 2,
              borderRadius: '50%',
              overflow: 'hidden',
              border: '2.5px solid #F4F2EC',
              boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65)',
              backgroundColor: '#0E1117',
              zIndex: 7,
            }}
          >
            {loupe.side === 'left' && renderLoupeLayer(leftSrc, 0, 0)}
            {loupe.side === 'right' && renderLoupeLayer(rightSrc, 0, 0)}
            {loupe.side === 'split' && (
              <>
                {renderLoupeLayer(rightSrc, 0, 0)}
                {renderLoupeLayer(leftSrc, 50, 0)}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: '50%',
                    width: 1.5,
                    backgroundColor: '#F4F2EC',
                  }}
                />
              </>
            )}
            <div
              style={{
                position: 'absolute',
                bottom: 8,
                left: 0,
                right: 0,
                textAlign: 'center',
                fontFamily: FONTS.MONO,
                fontSize: 12,
                color: '#F4F2EC',
                textShadow: '0 1px 4px rgba(0,0,0,0.9)',
              }}
            >
              {loupe.zoom.toFixed(1)}× 局部放大
            </div>
          </div>
        </>
      )}
    </div>
  );
};
