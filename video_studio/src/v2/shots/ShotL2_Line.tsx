import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { Hud } from '../components/Hud';
import { LevelCard } from '../components/LevelCard';
import { PixelGrid } from '../components/PixelGrid';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

const CELL = 60;
const P0 = { x: 7, y: 12 };
const P1 = { x: 24, y: 5 };

function computeBresenham(x0: number, y0: number, x1: number, y1: number) {
  const steps: { x: number; y: number; err: number }[] = [];
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    steps.push({ x, y, err });
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
  return steps;
}

const LINE_CELLS = computeBresenham(P0.x, P0.y, P1.x, P1.y); // 18 cells

const SUBS: SubtitleCue[] = [
  { start: 20, end: 152, text: '不用浮点除法，纯整数加减就能连成直线。' },
];

export const ShotL2_Line: React.FC = () => {
  const frame = useCurrentFrame(); // 0..160

  const p0Enter = crispSpring(frame, 20);
  const p1Enter = crispSpring(frame, 40);

  // Active cell index starting f60, stepping 1 cell every 3 frames
  const activeCount =
    frame < 60 ? 0 : Math.min(LINE_CELLS.length, Math.floor((frame - 60) / 3) + 1);
  const currentStep = activeCount > 0 ? LINE_CELLS[activeCount - 1] : null;
  const errFade = crispSpring(frame, 60);

  // Subtle ideal vector guideline behind pixels
  const lineReveal = interpolate(frame, [48, 72], [0, 0.35], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <ShotShell dur={160} theme="dark">
      <PixelGrid cellSize={CELL} lineColor="rgba(236, 232, 223, 0.12)" opacity={0.85} />

      {/* Bresenham Pixel Strip */}
      {LINE_CELLS.map((cell, idx) => {
        const startF = 60 + idx * 3;
        if (frame < startF) return null;
        const pop = crispSpring(frame, startF);
        const isHead = idx === activeCount - 1 && frame < 120;
        return (
          <div
            key={`${cell.x}-${cell.y}`}
            style={{
              position: 'absolute',
              left: cell.x * CELL,
              top: cell.y * CELL,
              width: CELL,
              height: CELL,
              backgroundColor: isHead ? V2_COLORS.ink : V2_COLORS.teal,
              opacity: 0.88 * pop,
              transform: `scale(${0.5 + 0.5 * pop})`,
            }}
          />
        );
      })}

      {/* Ideal Endpoint Line Reference */}
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <line
          x1={(P0.x + 0.5) * CELL}
          y1={(P0.y + 0.5) * CELL}
          x2={(P1.x + 0.5) * CELL}
          y2={(P1.y + 0.5) * CELL}
          stroke={V2_COLORS.ink}
          strokeWidth={1.5}
          strokeDasharray="6 5"
          opacity={lineReveal}
        />
        {frame >= 20 && (
          <circle
            cx={(P0.x + 0.5) * CELL}
            cy={(P0.y + 0.5) * CELL}
            r={8 * p0Enter}
            fill={V2_COLORS.ink}
          />
        )}
        {frame >= 40 && (
          <circle
            cx={(P1.x + 0.5) * CELL}
            cy={(P1.y + 0.5) * CELL}
            r={8 * p1Enter}
            fill={V2_COLORS.ink}
          />
        )}
      </svg>

      {/* Integer Error Accumulator Readout */}
      {currentStep && (
        <div
          style={{
            position: 'absolute',
            left: P0.x * CELL,
            top: (P1.y - 1.5) * CELL,
            opacity: errFade,
            fontFamily: V2_FONTS.MONO,
            fontSize: 16,
            letterSpacing: '0.06em',
            color: V2_COLORS.muted,
          }}
        >
          BRESENHAM · ({currentStep.x}, {currentStep.y}) · err ={' '}
          <span style={{ color: V2_COLORS.ink, fontWeight: 700 }}>{currentStep.err}</span>
        </div>
      )}

      <LevelCard level={2} title="一条线" />
      <Hud levelText="LEVEL 02 / 09 · 一条线" cpuMsText="CPU —" delay={38} />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
