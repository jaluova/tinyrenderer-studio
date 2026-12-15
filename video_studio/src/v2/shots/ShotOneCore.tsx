import React from 'react';
import { evolvePath, getLength, getPointAtLength } from '@remotion/paths';
import { useCurrentFrame } from 'remotion';
import { Hud } from '../components/Hud';
import { ShotShell } from '../components/ShotShell';
import { Stamp } from '../components/Stamp';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS, VIDEO_H, VIDEO_W } from '../design/tokens';
import { crispSpring, easeProgress } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 18, end: 272, text: '一套零依赖 C++ 核心，驱动命令行、桌面与网页三端。' },
];

const CENTER = { x: 540, y: 505 };
const TARGETS = [
  {
    id: 'cli',
    label: '离线 CLI 批处理',
    path: 'src/cli/main.cpp',
    detail: '无窗口直出 RGBA8 · 精准消融计时',
    x: 1360,
    y: 265,
    start: 40,
  },
  {
    id: 'sdl',
    label: 'SDL2 原生桌面窗',
    path: 'src/viewer/main.cpp',
    detail: '仅 SDL_UpdateTexture 贴入帧缓冲',
    x: 1360,
    y: 505,
    start: 80,
  },
  {
    id: 'wasm',
    label: 'WASM 网页工作台',
    path: 'src/web/wasm_bridge.cpp',
    detail: 'ctx.putImageData 上屏 · 零 WebGL',
    x: 1360,
    y: 745,
    start: 120,
  },
];

export const ShotOneCore: React.FC = () => {
  const frame = useCurrentFrame(); // 0..280
  const corePop = crispSpring(frame, 10);

  return (
    <ShotShell dur={280} theme="dark" pushEnd={1.03}>
      <svg
        width={VIDEO_W}
        height={VIDEO_H}
        viewBox={`0 0 ${VIDEO_W} ${VIDEO_H}`}
        style={{ position: 'absolute', inset: 0 }}
      >
        {/* Central Core Node */}
        <g opacity={corePop} transform={`translate(${CENTER.x}, ${CENTER.y}) scale(${0.8 + 0.2 * corePop})`}>
          <circle cx={0} cy={0} r={146} fill="#0F141D" stroke={V2_COLORS.teal} strokeWidth={2} />
          <text
            x={0}
            y={-28}
            textAnchor="middle"
            fill={V2_COLORS.teal}
            fontFamily={V2_FONTS.MONO}
            fontSize={15}
            letterSpacing="0.12em"
          >
            PURE C++17 CORE
          </text>
          <text
            x={0}
            y={12}
            textAnchor="middle"
            fill={V2_COLORS.ink}
            fontFamily={V2_FONTS.SERIF}
            fontSize={38}
            fontWeight={700}
          >
            src/core/
          </text>
          <text
            x={0}
            y={46}
            textAnchor="middle"
            fill={V2_COLORS.muted}
            fontFamily={V2_FONTS.MONO}
            fontSize={13.5}
          >
            math · camera · mesh · renderer
          </text>
        </g>

        {/* Three Animated Paths & Traveling Pulses */}
        {TARGETS.map((t) => {
          const lineP = easeProgress(frame, t.start, t.start + 45);
          const nodePop = crispSpring(frame, t.start + 28);
          const xStart = CENTER.x + 146;
          const xEnd = t.x - 190;
          const midX = (xStart + xEnd) / 2;
          const d = `M ${xStart} ${CENTER.y} C ${midX} ${CENTER.y}, ${midX} ${t.y}, ${xEnd} ${t.y}`;
          const evo = evolvePath(lineP, d);

          // Traveling dot along drawn curve
          const totalLen = getLength(d);
          const dotFrac = ((frame - t.start) % 70) / 70;
          const dotPos = lineP > 0.92 && totalLen > 0 ? getPointAtLength(d, dotFrac * totalLen) : null;

          return (
            <g key={t.id}>
              {lineP > 0.01 && (
                <path
                  d={d}
                  fill="none"
                  stroke={V2_COLORS.teal}
                  strokeWidth={2}
                  strokeDasharray={evo.strokeDasharray}
                  strokeDashoffset={evo.strokeDashoffset}
                  opacity={0.78}
                />
              )}
              {dotPos && (
                <circle cx={dotPos.x} cy={dotPos.y} r={4.5} fill={V2_COLORS.ink} />
              )}

              {frame >= t.start + 28 && (
                <g opacity={nodePop} transform={`translate(${t.x}, ${t.y})`}>
                  <line x1={-190} y1={-46} x2={-190} y2={46} stroke={V2_COLORS.teal} strokeWidth={2} />
                  <text
                    x={-166}
                    y={-12}
                    fill={V2_COLORS.ink}
                    fontFamily={V2_FONTS.SERIF}
                    fontSize={28}
                    fontWeight={700}
                  >
                    {t.label}
                  </text>
                  <text
                    x={-166}
                    y={16}
                    fill={V2_COLORS.teal}
                    fontFamily={V2_FONTS.MONO}
                    fontSize={14}
                  >
                    {t.path}
                  </text>
                  <text
                    x={-166}
                    y={40}
                    fill={V2_COLORS.muted}
                    fontFamily={V2_FONTS.SANS}
                    fontSize={15}
                  >
                    {t.detail}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Editorial Stamp */}
      <div style={{ position: 'absolute', right: 84, bottom: 112 }}>
        <Stamp text="报告 第 2 节" startFrame={210} color={V2_COLORS.teal} rotateDeg={-2} />
      </div>

      <Hud levelText="ARCHITECTURE · 一核三端" cpuMsText="ZERO EXTERNAL GPU API" delay={6} />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
