import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import telemetry from '../data/telemetry.json';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 0, end: 210, text: '同一机位下逐层切换 7 种调试视图：先由完整 PBR 着色切入深度消隐线框与线框叠加。' },
  { start: 210, end: 474, text: '随后检查切线扰动世界法线、UV 坐标分布、1/w 棋盘格连续性与线性化视空间深度缓冲。' },
];

const MODES = [
  { id: 'shaded', zh: '真实着色 (Blinn-Phong + PBR)', desc: '完整 5 通道贴图与切线空间法线光照' },
  { id: 'wireframe', zh: '深度消隐纯线框', desc: '基于三角边沿抗锯齿与深度测试消隐背面线条' },
  { id: 'wireframe_overlay', zh: '线框与真实着色叠加', desc: '直观察看三角面密度与硬边特征线分布' },
  { id: 'normal', zh: '切线扰动世界法线', desc: '检验 Gram-Schmidt TBN 与表面微法线方向连续性' },
  { id: 'uv', zh: 'UV 纹理坐标映射', desc: 'R/G 通道可视化每个像素插值得到的纹理坐标' },
  { id: 'uv_checker', zh: '16×16 棋盘格采样验证', desc: '检测跨三角面贴图缩放、拉伸与岛边界撕裂' },
  { id: 'depth', zh: '线性化视空间深度缓冲', desc: '由近至远灰度渐变验证 [0, 1] 深度缓冲精度' },
] as const;

export const Scene05_SevenModes: React.FC = () => {
  const frame = useCurrentFrame(); // 0..480 (7 modes, ~68.5 frames each)
  const stepF = 480 / MODES.length;
  const activeIdx = Math.min(MODES.length - 1, Math.floor(frame / stepF));
  const local = frame - activeIdx * stepF;

  const prevIdx = Math.max(0, activeIdx - 1);
  // Luminous horizontal scan-bar wipe on mode transitions (except mode 0 initial)
  const wipe =
    activeIdx === 0
      ? 1
      : interpolate(local, [0, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const prevMode = MODES[prevIdx];
  const curMode = MODES[activeIdx];
  const modeStat = (telemetry.debug_modes as Record<string, { time_ms: number; tris_drawn: number }>)[curMode.id];

  return (
    <EditorialStage theme="dark" chapter={SCENE_RANGES.s05.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          top: 96,
          left: 88,
          right: 88,
          bottom: 112,
          display: 'grid',
          gridTemplateColumns: '690px 1fr',
          gap: 58,
          alignItems: 'center',
        }}
      >
        {/* Left: 800x800 2x SSAA Scan Wipe Frame */}
        <div
          style={{
            position: 'relative',
            width: 688,
            height: 688,
            backgroundColor: '#0E1117',
            border: `1.5px solid ${COLORS.DARK_RULE}`,
            borderRadius: 6,
            overflow: 'hidden',
            boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
          }}
        >
          <Img
            src={staticFile(`media/debug/${prevMode.id}.png`)}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <Img
            src={staticFile(`media/debug/${curMode.id}.png`)}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              clipPath: `inset(0 ${(100 - wipe * 100).toFixed(2)}% 0 0)`,
            }}
          />
          {wipe > 0.01 && wipe < 0.99 && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: `${(wipe * 100).toFixed(2)}%`,
                width: 2.5,
                backgroundColor: COLORS.DARK_BLUE,
                boxShadow: '0 0 14px rgba(123, 157, 242, 0.8)',
              }}
            />
          )}
          <div
            style={{
              position: 'absolute',
              bottom: 16,
              left: 16,
              padding: '6px 14px',
              backgroundColor: 'rgba(14, 17, 23, 0.88)',
              border: `1px solid ${COLORS.DARK_RULE}`,
              borderRadius: 4,
              fontFamily: FONTS.MONO,
              fontSize: 13.5,
              color: COLORS.DARK_INK,
            }}
          >
            MODE 0{activeIdx + 1} · {curMode.id} · 800×800 2×SSAA · {modeStat?.time_ms.toFixed(1)} ms
          </div>
        </div>

        {/* Right: Architectural 7-Mode Index Rail */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ marginBottom: 8 }}>
            <h2 style={{ margin: 0, fontFamily: FONTS.SERIF, fontSize: 36, color: COLORS.DARK_INK }}>
              七种管线调试通道对齐审视
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: 17, color: COLORS.DARK_GRAY }}>
              相同机位 (Yaw 24°, Pitch 10°) 与光源向量下，逐层透视光栅管线内部状态
            </p>
          </div>

          {MODES.map((m, i) => {
            const isActive = i === activeIdx;
            return (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '13px 20px',
                  borderRadius: 5,
                  backgroundColor: isActive ? COLORS.DARK_ELEVATED : COLORS.DARK_SURFACE,
                  border: `1.5px solid ${isActive ? COLORS.DARK_BLUE : COLORS.DARK_RULE}`,
                  opacity: isActive ? 1 : 0.65,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <span
                    style={{
                      fontFamily: FONTS.MONO,
                      fontSize: 14,
                      fontWeight: 700,
                      color: isActive ? COLORS.DARK_BLUE : COLORS.DARK_GRAY,
                    }}
                  >
                    0{i + 1}
                  </span>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: COLORS.DARK_INK }}>{m.zh}</div>
                    {isActive && (
                      <div style={{ fontSize: 14, color: COLORS.DARK_GRAY, marginTop: 3 }}>{m.desc}</div>
                    )}
                  </div>
                </div>
                <span style={{ fontFamily: FONTS.MONO, fontSize: 13.5, color: isActive ? COLORS.DARK_TEAL : COLORS.DARK_GRAY }}>
                  --mode {m.id}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </EditorialStage>
  );
};
