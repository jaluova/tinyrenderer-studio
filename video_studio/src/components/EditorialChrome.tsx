import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONTS, TOTAL_FRAMES } from '../design/tokens';

export interface SubtitleCue {
  start: number; // local frame inside scene
  end: number;   // local frame inside scene
  text: string;
}

interface StageProps {
  theme: 'paper' | 'dark';
  chapter: string;
  subtitles?: SubtitleCue[];
  showGrid?: boolean;
  children: React.ReactNode;
}

export const EditorialStage: React.FC<StageProps> = ({
  theme,
  chapter,
  subtitles = [],
  showGrid = true,
  children,
}) => {
  const frame = useCurrentFrame(); // local to enclosing Sequence
  const { fps } = useVideoConfig();

  const isPaper = theme === 'paper';
  const bg = isPaper ? COLORS.PAPER : COLORS.DARK_BG;
  const fg = isPaper ? COLORS.INK : COLORS.DARK_INK;
  const rule = isPaper ? COLORS.RULE : COLORS.DARK_RULE;
  const muted = isPaper ? COLORS.GRAY : COLORS.DARK_GRAY;
  const accent = isPaper ? COLORS.BLUE : COLORS.DARK_BLUE;

  const activeSub = subtitles.find((s) => frame >= s.start && frame < s.end);
  const subOpacity = activeSub
    ? interpolate(
        frame,
        [activeSub.start, activeSub.start + 10, activeSub.end - 10, activeSub.end],
        [0, 1, 1, 0],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      )
    : 0;
  const subY = activeSub
    ? interpolate(frame, [activeSub.start, activeSub.start + 12], [10, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;

  const enterSpr = spring({ frame, fps, config: { damping: 22, stiffness: 120 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: bg,
        color: fg,
        fontFamily: FONTS.SANS,
        overflow: 'hidden',
      }}
    >
      {/* Subtle Architectural Dot / Hairline Grid */}
      {showGrid && (
        <svg
          width={1920}
          height={1080}
          viewBox="0 0 1920 1080"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: isPaper ? 0.45 : 0.25 }}
        >
          <defs>
            <pattern id={`dots-${theme}`} width="40" height="40" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1.15" fill={rule} />
            </pattern>
          </defs>
          <rect width="1920" height="1080" fill={`url(#dots-${theme})`} />
          {/* Editorial Registration Corner Ticks */}
          <path d="M 48 64 L 48 48 L 64 48" fill="none" stroke={rule} strokeWidth="1.5" />
          <path d="M 1856 48 L 1872 48 L 1872 64" fill="none" stroke={rule} strokeWidth="1.5" />
          <path d="M 48 1016 L 48 1032 L 64 1032" fill="none" stroke={rule} strokeWidth="1.5" />
          <path d="M 1856 1032 L 1872 1032 L 1872 1016" fill="none" stroke={rule} strokeWidth="1.5" />
        </svg>
      )}

      {/* Subtle Ambient Vignette on Darkroom Scenes */}
      {!isPaper && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse at 50% 42%, rgba(36, 72, 137, 0.10) 0%, rgba(14, 17, 23, 0) 62%, rgba(7, 9, 13, 0.55) 100%)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Top Editorial Header Strip */}
      <div
        style={{
          position: 'absolute',
          top: 32,
          left: 64,
          right: 64,
          height: 36,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `1px solid ${isPaper ? COLORS.RULE_FAINT : COLORS.DARK_RULE}`,
          paddingBottom: 10,
          opacity: enterSpr,
          zIndex: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span
            style={{
              width: 8,
              height: 8,
              backgroundColor: accent,
              display: 'inline-block',
            }}
          />
          <span
            style={{
              fontFamily: FONTS.MONO,
              fontSize: 15,
              letterSpacing: '0.08em',
              color: muted,
              fontWeight: 600,
            }}
          >
            {chapter}
          </span>
        </div>

        <div
          style={{
            fontFamily: FONTS.MONO,
            fontSize: 14,
            letterSpacing: '0.06em',
            color: muted,
          }}
        >
          TINYRENDERER · 100% PURE-CPU C++17 SOFTWARE RASTERIZER
        </div>
      </div>

      {/* Main Content Slot */}
      <AbsoluteFill style={{ zIndex: 10 }}>{children}</AbsoluteFill>

      {/* Bottom Editorial Subtitle Bar */}
      {activeSub && subOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            bottom: 34,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 30,
            opacity: subOpacity,
            transform: `translateY(${subY}px)`,
          }}
        >
          <div
            style={{
              maxWidth: 1260,
              padding: '10px 28px',
              backgroundColor: isPaper ? 'rgba(24, 30, 41, 0.88)' : 'rgba(22, 27, 36, 0.90)',
              border: `1px solid ${isPaper ? 'rgba(255,255,255,0.12)' : COLORS.DARK_RULE}`,
              borderRadius: 6,
              backdropFilter: 'blur(8px)',
              color: '#F4F2EC',
              fontSize: 24,
              lineHeight: 1.45,
              fontWeight: 500,
              letterSpacing: '0.02em',
              textAlign: 'center',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.22)',
            }}
          >
            {activeSub.text}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** Global 2px hairline progress bar pinned at top across the full composition */
export const GlobalProgressHairline: React.FC = () => {
  const frame = useCurrentFrame();
  const pct = Math.min(100, Math.max(0, (frame / TOTAL_FRAMES) * 100));
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 3,
        backgroundColor: 'rgba(128, 140, 160, 0.18)',
        zIndex: 100,
      }}
    >
      <div
        style={{
          width: `${pct}%`,
          height: '100%',
          backgroundColor: COLORS.BLUE,
        }}
      />
    </div>
  );
};
