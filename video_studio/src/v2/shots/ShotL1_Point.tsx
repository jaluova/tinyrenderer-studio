import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { Hud } from '../components/Hud';
import { LevelCard } from '../components/LevelCard';
import { PixelGrid } from '../components/PixelGrid';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';

const GRID_W = 32;
const GRID_H = 18;
const CELL = 60;
const PX_X = 15;
const PX_Y = 8;
const IDX = PX_Y * GRID_W + PX_X; // 271

const SUBS: SubtitleCue[] = [
  { start: 20, end: 152, text: '一切渲染，都从向帧缓冲写入一个像素开始。' },
];

export const ShotL1_Point: React.FC = () => {
  const frame = useCurrentFrame(); // 0..160
  const gridOpacity = interpolate(frame, [0, 20], [0, 0.85], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  // Pixel ignites on Beat 2 (f40)
  const ptPop = crispSpring(frame, 40);
  const codeReveal = crispSpring(frame, 52);
  const codeText = `fb[${PX_Y}·${GRID_W} + ${PX_X}] = fb[${IDX}] = (95, 253, 255)`;
  const typedLen = Math.floor(
    interpolate(frame, [52, 108], [0, codeText.length], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );

  return (
    <ShotShell dur={160} theme="dark">
      <PixelGrid
        cellSize={CELL}
        lineColor="rgba(236, 232, 223, 0.12)"
        opacity={gridOpacity}
      />

      {/* Target Pixel Cell (15, 8) */}
      {frame >= 40 && (
        <div
          style={{
            position: 'absolute',
            left: PX_X * CELL,
            top: PX_Y * CELL,
            width: CELL,
            height: CELL,
            backgroundColor: V2_COLORS.teal,
            opacity: ptPop,
            transform: `scale(${0.25 + 0.75 * ptPop})`,
            transformOrigin: 'center center',
          }}
        />
      )}

      {/* Framebuffer Index Callout beside Pixel */}
      {frame >= 52 && (
        <div
          style={{
            position: 'absolute',
            left: (PX_X + 1) * CELL + 24,
            top: PX_Y * CELL + 18,
            opacity: codeReveal,
            fontFamily: V2_FONTS.MONO,
            fontSize: 18,
            letterSpacing: '0.04em',
            color: V2_COLORS.ink,
            pointerEvents: 'none',
          }}
        >
          {codeText.slice(0, typedLen)}
        </div>
      )}

      <LevelCard level={1} title="一个点" />
      <Hud levelText="LEVEL 01 / 09 · 一个点" cpuMsText="CPU —" delay={38} />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
