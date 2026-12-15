import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { EASE_OUT_EXPO, clamp01 } from '../lib/beat';

export interface ChapterDef {
  id: string;
  indexLabel: string;
  title: string;
  from: number;
  dur: number;
}

export const UPGRADED_CHAPTERS: ChapterDef[] = [
  { id: 'build', indexLabel: '01', title: '逐关构建', from: 480, dur: 2160 },
  { id: 'studio', indexLabel: '02', title: '在线工作台', from: 2640, dur: 880 },
  { id: 'code', indexLabel: '03', title: '核心源码', from: 3520, dur: 960 },
  { id: 'bugs', indexLabel: '04', title: '边界找茬', from: 4480, dur: 1080 },
  { id: 'bench', indexLabel: '05', title: '网格实测', from: 5560, dur: 1160 },
  { id: 'deliver', indexLabel: '06', title: '交付收官', from: 6720, dur: 320 },
];

export interface ChapterProgressBarProps {
  chapters?: ChapterDef[];
  frameOverride?: number;
  theme?: 'dark' | 'paper';
  hideBeforeFrame?: number;
  fadeOutAtFrame?: number;
}

export const ChapterProgressBar: React.FC<ChapterProgressBarProps> = ({
  chapters = UPGRADED_CHAPTERS,
  frameOverride,
  theme = 'dark',
  hideBeforeFrame = 480,
  fadeOutAtFrame = 7040,
}) => {
  const currentFrame = useCurrentFrame();
  const frame = frameOverride ?? currentFrame;

  if (frame < hideBeforeFrame) {
    return null;
  }

  const enterT = interpolate(frame, [hideBeforeFrame, hideBeforeFrame + 24], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  const exitT = interpolate(frame, [fadeOutAtFrame, fadeOutAtFrame + 20], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  const opacity = Math.min(enterT, exitT);
  if (opacity <= 0.005) {
    return null;
  }

  const translateY = (1 - enterT) * -10;
  const scaleX = 0.92 + 0.08 * enterT;

  const isDark = theme === 'dark';
  const trackIdle = isDark ? 'rgba(236, 232, 223, 0.13)' : 'rgba(27, 31, 39, 0.12)';
  const fillDone = isDark ? 'rgba(95, 212, 180, 0.48)' : 'rgba(15, 118, 110, 0.55)';
  const fillActive = isDark ? V2_COLORS.teal : '#0F766E';
  const tipGlow = isDark
    ? '0 0 8px rgba(95, 212, 180, 0.9), 0 0 2px #ECE8DF'
    : '0 0 6px rgba(15, 118, 110, 0.5)';
  const textActive = isDark ? 'rgba(236, 232, 223, 0.88)' : V2_COLORS.paperInk;

  return (
    <div
      style={{
        position: 'absolute',
        top: 12,
        left: 64,
        right: 64,
        display: 'flex',
        gap: 10,
        opacity,
        transform: `translateY(${translateY}px) scaleX(${scaleX})`,
        transformOrigin: 'center top',
        pointerEvents: 'none',
        zIndex: 32,
      }}
    >
      {chapters.map((ch) => {
        const end = ch.from + ch.dur;
        const isDone = frame >= end;
        const isActive = frame >= ch.from && frame < end;
        const progress = isDone
          ? 1
          : isActive
            ? clamp01((frame - ch.from) / Math.max(1, ch.dur))
            : 0;

        return (
          <div
            key={ch.id}
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Whisper-thin 2px rail */}
            <div
              style={{
                position: 'relative',
                height: 2,
                borderRadius: 1,
                backgroundColor: trackIdle,
              }}
            >
              {(isDone || isActive) && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${progress * 100}%`,
                    borderRadius: 1,
                    backgroundColor: isActive ? fillActive : fillDone,
                  }}
                />
              )}
              {isActive && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${progress * 100}%`,
                    top: '50%',
                    width: 5,
                    height: 5,
                    borderRadius: '50%',
                    backgroundColor: isDark ? '#ECE8DF' : '#0F766E',
                    transform: 'translate(-50%, -50%)',
                    boxShadow: tipGlow,
                  }}
                />
              )}
            </div>

            {/* ONLY the active chapter displays its minimal label */}
            {isActive && (
              <div
                style={{
                  marginTop: 5,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  height: 13,
                  lineHeight: '13px',
                  fontSize: 11,
                  whiteSpace: 'nowrap',
                }}
              >
                <span
                  style={{
                    fontFamily: V2_FONTS.MONO,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: fillActive,
                  }}
                >
                  {ch.indexLabel} ·
                </span>
                <span
                  style={{
                    fontFamily: V2_FONTS.SANS,
                    fontWeight: 500,
                    letterSpacing: '0.04em',
                    color: textActive,
                  }}
                >
                  {ch.title}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
