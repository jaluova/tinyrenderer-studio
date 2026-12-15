import React from 'react';
import { evolvePath } from '@remotion/paths';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import triMask from '../../../public/media/v2/tri_mask.json';
import { Hud } from '../components/Hud';
import { PixelGrid } from '../components/PixelGrid';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS, VIDEO_H, VIDEO_W } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO, easeProgress } from '../lib/beat';

const CELL = triMask.cellSize1080p; // 60px -> 32*60 = 1920, 18*60 = 1080
const VERTS = triMask.vertices;

const SUBS: SubtitleCue[] = [
  { start: 16, end: 118, text: '三个顶点，围出一块区域。' },
  { start: 122, end: 232, text: '逐个格子问一句：你在三条边的里面吗？' },
  { start: 236, end: 392, text: '在里面的，就按到三个顶点的远近混合颜色。' },
];

export const L3TriangleSample: React.FC = () => {
  const frame = useCurrentFrame(); // 0..400

  // Continuous gentle camera push (1.00 -> 1.03)
  const cameraScale = interpolate(frame, [0, 400], [1.0, 1.03], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Final crossfade to 128x72 2xSSAA engine output (f315..348)
  const ssaaT = easeProgress(frame, 315, 348);
  const gridOpacity = interpolate(frame, [0, 18, 315, 346], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  // Edge paths A->B, B->C, C->A in 1920x1080 coordinates
  const pts = VERTS.map((v) => ({
    x: v.sx * CELL,
    y: v.sy * CELL,
    id: v.id,
    uv: v.uv,
  }));

  const edges = [
    { d: `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`, start: 65, end: 82 },
    { d: `M ${pts[1].x} ${pts[1].y} L ${pts[2].x} ${pts[2].y}`, start: 82, end: 99 },
    { d: `M ${pts[2].x} ${pts[2].y} L ${pts[0].x} ${pts[0].y}`, start: 99, end: 116 },
  ];

  // Vertex bounding box aligned to grid cells
  const boxMinX = Math.floor(Math.min(...pts.map((p) => p.x)) / CELL) * CELL;
  const boxMaxX = (Math.floor(Math.max(...pts.map((p) => p.x)) / CELL) + 1) * CELL;
  const boxMinY = Math.floor(Math.min(...pts.map((p) => p.y)) / CELL) * CELL;
  const boxMaxY = (Math.floor(Math.max(...pts.map((p) => p.y)) / CELL) + 1) * CELL;
  const bboxT = crispSpring(frame, 115);

  // Scanline Y progression from top of bbox to bottom
  const scanRowFloat = interpolate(frame, [145, 255], [triMask.bbox.minY, triMask.bbox.maxY + 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scanActive = frame >= 145 && frame <= 268;
  const scanOpacity = scanActive
    ? Math.min(
        easeProgress(frame, 145, 155),
        1 - easeProgress(frame, 255, 268),
      )
    : 0;

  // Group pixel activation in scanline row-major order
  const rowCounts = new Map<number, number>();
  const pixelOrderMap = new Map<string, number>();
  let runningIdx = 0;
  for (const px of triMask.pixels) {
    const colInRow = rowCounts.get(px.y) ?? 0;
    rowCounts.set(px.y, colInRow + 1);
    pixelOrderMap.set(`${px.x},${px.y}`, runningIdx++);
  }

  // Formula block on open top-left corner (clear of triangle)
  const formulaEnter = crispSpring(frame, 140);
  const formulaFadeOut = 1 - easeProgress(frame, 308, 330);
  const formulaOpacity = formulaEnter * formulaFadeOut;

  // Final SSAA badge
  const ssaaLabelT = crispSpring(frame, 330);

  return (
    <AbsoluteFill style={{ backgroundColor: V2_COLORS.void, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `scale(${cameraScale})`,
          transformOrigin: 'center center',
        }}
      >
        {/* 32x18 Rasterized Pixels (White Edge Test -> True CPU UV Color) */}
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - ssaaT }}>
          {triMask.pixels.map((px) => {
            const actStart = 148 + (px.y - triMask.bbox.minY) * 8.5 + (px.x - triMask.bbox.minX) * 0.45;
            if (frame < actStart) {
              return null;
            }
            const pop = crispSpring(frame, actStart);
            const colorBlend = easeProgress(frame, actStart + 10, actStart + 24);
            const r = Math.round(236 * (1 - colorBlend) + px.rgb[0] * colorBlend);
            const g = Math.round(232 * (1 - colorBlend) + px.rgb[1] * colorBlend);
            const b = Math.round(223 * (1 - colorBlend) + px.rgb[2] * colorBlend);
            const alpha = 0.88 + 0.12 * colorBlend;

            return (
              <div
                key={`${px.x}-${px.y}`}
                style={{
                  position: 'absolute',
                  left: px.x * CELL,
                  top: px.y * CELL,
                  width: CELL,
                  height: CELL,
                  backgroundColor: `rgba(${r}, ${g}, ${b}, ${alpha})`,
                  transform: `scale(${0.65 + 0.35 * pop})`,
                  opacity: pop,
                }}
              />
            );
          })}
        </div>

        {/* Real CPU 128x72 2xSSAA Render Reveal */}
        {ssaaT > 0.005 && (
          <div style={{ position: 'absolute', inset: 0, opacity: ssaaT }}>
            <Img
              src={staticFile('media/v2/tri_128x72_ssaa.png')}
              style={{
                width: VIDEO_W,
                height: VIDEO_H,
                display: 'block',
                imageRendering: 'pixelated',
              }}
            />
          </div>
        )}

        {/* 60px Pixel Grid (32x18) */}
        <PixelGrid
          cellSize={CELL}
          lineColor="rgba(236, 232, 223, 0.12)"
          opacity={gridOpacity}
        />

        {/* Bounding Box + Triangle Vector Overlay */}
        <svg
          width={VIDEO_W}
          height={VIDEO_H}
          viewBox={`0 0 ${VIDEO_W} ${VIDEO_H}`}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          {/* Dashed Bounding Box */}
          {frame >= 115 && (
            <rect
              x={boxMinX}
              y={boxMinY}
              width={boxMaxX - boxMinX}
              height={boxMaxY - boxMinY}
              fill="none"
              stroke={V2_COLORS.teal}
              strokeWidth={1.5}
              strokeDasharray="8 6"
              opacity={bboxT * 0.55 * (1 - ssaaT)}
            />
          )}

          {/* Triangle Edge Paths */}
          {edges.map((edge, idx) => {
            const p = easeProgress(frame, edge.start, edge.end);
            if (p <= 0) return null;
            const evo = evolvePath(p, edge.d);
            return (
              <path
                key={idx}
                d={edge.d}
                fill="none"
                stroke={V2_COLORS.ink}
                strokeWidth={2}
                strokeDasharray={evo.strokeDasharray}
                strokeDashoffset={evo.strokeDashoffset}
                opacity={0.9 * (1 - ssaaT)}
              />
            );
          })}

          {/* Three Vertices dropping on Beats 1, 2, 3 */}
          {pts.map((pt, idx) => {
            const vStart = 20 + idx * 20;
            if (frame < vStart) return null;
            const p = crispSpring(frame, vStart);
            const r = 7 * p;
            const labelNames = ['v₀', 'v₁', 'v₂'];
            const labelOffset = idx === 2 ? { dx: 16, dy: -8 } : idx === 0 ? { dx: -44, dy: 24 } : { dx: 16, dy: 20 };

            return (
              <g key={pt.id} opacity={p * (1 - ssaaT * 0.85)}>
                <circle cx={pt.x} cy={pt.y} r={r + 8 * (1 - p)} fill="none" stroke={V2_COLORS.teal} strokeWidth={1.5} opacity={1 - p * 0.5} />
                <circle cx={pt.x} cy={pt.y} r={r} fill={V2_COLORS.ink} />
                <text
                  x={pt.x + labelOffset.dx}
                  y={pt.y + labelOffset.dy}
                  fill={V2_COLORS.ink}
                  fontFamily={V2_FONTS.MONO}
                  fontSize={16}
                  fontWeight={600}
                >
                  {labelNames[idx]}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Scanline Sweep Bar */}
        {scanOpacity > 0.01 && (
          <div
            style={{
              position: 'absolute',
              left: boxMinX - 24,
              width: boxMaxX - boxMinX + 48,
              top: scanRowFloat * CELL,
              height: 2,
              backgroundColor: V2_COLORS.teal,
              opacity: scanOpacity * 0.85,
              pointerEvents: 'none',
            }}
          />
        )}

        {/* Edge Function Formula (Top-Left Open Area) */}
        {formulaOpacity > 0.01 && (
          <div
            style={{
              position: 'absolute',
              left: 72,
              top: 132,
              opacity: formulaOpacity,
              transform: `translateY(${(1 - formulaEnter) * 14}px)`,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                fontFamily: V2_FONTS.SERIF,
                fontStyle: 'italic',
                fontSize: 32,
                color: V2_COLORS.ink,
                letterSpacing: '0.02em',
              }}
            >
              E<sub style={{ fontSize: 20, fontStyle: 'normal' }}>ab</sub>(p) = (b − a) × (p − a)
            </div>
            <div
              style={{
                marginTop: 8,
                fontFamily: V2_FONTS.MONO,
                fontSize: 13.5,
                letterSpacing: '0.08em',
                color: V2_COLORS.muted,
              }}
            >
              EDGE FUNCTION · BARYCENTRIC (α, β, γ)
            </div>
          </div>
        )}

        {/* Engine Real Output Callout (f330+) */}
        {frame >= 330 && (
          <div
            style={{
              position: 'absolute',
              left: 72,
              top: 132,
              opacity: ssaaLabelT,
              transform: `translateY(${(1 - ssaaLabelT) * 12}px)`,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                fontFamily: V2_FONTS.MONO,
                fontSize: 18,
                letterSpacing: '0.08em',
                color: V2_COLORS.teal,
                fontWeight: 600,
              }}
            >
              引擎真实输出 · 128×72 · 2×SSAA
            </div>
            <div
              style={{
                marginTop: 6,
                fontFamily: V2_FONTS.MONO,
                fontSize: 13.5,
                color: V2_COLORS.muted,
              }}
            >
              tinyrenderer_cli --mode uv --ssaa 2
            </div>
          </div>
        )}
      </div>

      {/* Top HUD */}
      <Hud
        levelText="LEVEL 03 / 09 · 一个三角形"
        cpuMsText={frame < 315 ? 'CPU 0.01 ms' : 'CPU 0.23 ms'}
      />

      {/* Subtitles */}
      <Subtitle cues={SUBS} theme="dark" />
    </AbsoluteFill>
  );
};
