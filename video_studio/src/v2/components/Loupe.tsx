import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

export interface LoupeProps {
  src: string;
  stageW: number;
  stageH: number;
  focusNormX: number;
  focusNormY: number;
  centerX?: number;
  centerY?: number;
  diameter?: number;
  zoom?: number;
  startFrame?: number;
  label?: string;
}

export const Loupe: React.FC<LoupeProps> = ({
  src,
  stageW,
  stageH,
  focusNormX,
  focusNormY,
  centerX,
  centerY,
  diameter = 240,
  zoom = 3,
  startFrame = 0,
  label,
}) => {
  const frame = useCurrentFrame();
  if (frame < startFrame) {
    return null;
  }

  const p = crispSpring(frame, startFrame);
  const fxPx = focusNormX * stageW;
  const fyPx = focusNormY * stageH;
  const cx = centerX ?? fxPx;
  const cy = centerY ?? fyPx;
  const radius = diameter / 2;

  const imgSrc = src.startsWith('media/') ? staticFile(src) : src;

  return (
    <div
      style={{
        position: 'absolute',
        left: cx - radius,
        top: cy - radius,
        width: diameter,
        height: diameter,
        opacity: Math.min(1, p * 1.4),
        transform: `scale(${0.4 + 0.6 * p})`,
        transformOrigin: 'center center',
        pointerEvents: 'none',
        zIndex: 15,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: diameter,
          height: diameter,
          borderRadius: '50%',
          overflow: 'hidden',
          border: `2px solid ${V2_COLORS.ink}`,
          backgroundColor: V2_COLORS.void,
          boxShadow: '0 18px 42px rgba(0, 0, 0, 0.65)',
        }}
      >
        <Img
          src={imgSrc}
          style={{
            position: 'absolute',
            left: radius - fxPx * zoom,
            top: radius - fyPx * zoom,
            width: stageW * zoom,
            height: stageH * zoom,
            maxWidth: 'none',
            display: 'block',
          }}
        />
        {/* Crisp subtle reticle inside loupe */}
        <svg
          width={diameter}
          height={diameter}
          viewBox={`0 0 ${diameter} ${diameter}`}
          style={{ position: 'absolute', inset: 0 }}
        >
          <circle
            cx={radius}
            cy={radius}
            r={12}
            fill="none"
            stroke="rgba(236, 232, 223, 0.55)"
            strokeWidth={1}
          />
        </svg>
      </div>
      {label && (
        <div
          style={{
            marginTop: 8,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              padding: '3px 10px',
              borderRadius: 3,
              backgroundColor: 'rgba(7, 8, 11, 0.82)',
              fontFamily: V2_FONTS.MONO,
              fontSize: 13,
              letterSpacing: '0.08em',
              color: V2_COLORS.ink,
              whiteSpace: 'nowrap',
            }}
          >
            {label}
          </span>
        </div>
      )}
    </div>
  );
};
