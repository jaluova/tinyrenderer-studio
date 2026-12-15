import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 8, end: 190, text: '图形学核心代码集中在 src/core/：依次执行网格解析、MVP 投影、齐次裁剪、光栅化插值与材质着色。' },
  { start: 190, end: 410, text: '同一套零外部图形库核心直接驱动命令行实验、SDL2 原生窗口与浏览器 WASM 工作台，完全在 CPU 逐像素出图。' },
];

export const Scene02_Architecture: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpr = spring({ frame, fps, config: { damping: 20, stiffness: 120 } });
  const stages = [
    { idx: '01', name: '资产解析与 TBN', detail: 'OBJ / MTL 载入 · 三元组去重 · 扇形三角化 · Gram-Schmidt 切线正交化', file: 'mesh.cpp' },
    { idx: '02', name: '几何变换与裁剪', detail: '右手 LookAt · 透视投影 · w ≥ 10⁻⁴ 保护 · 近平面 z + w ≥ 0 裁剪', file: 'math.h / renderer.cpp' },
    { idx: '03', name: '光栅化与深度测试', detail: '包围盒整数对齐 · 边缘函数覆盖判定 · 1/w 透视校正 · [0,1] Z-Buffer', file: 'renderer.cpp' },
    { idx: '04', name: '材质着色与超采样', detail: '切线空间法线扰动 · Blinn-Phong + AO / 自发光 · 2×2 盒式降采抗锯齿', file: 'renderer.cpp' },
  ];

  const frontends = [
    {
      tag: 'FRONTEND A',
      title: '离线 CLI 批处理实验',
      path: 'src/cli/main.cpp',
      pts: ['零外部库直接编译运行', '精准毫秒计时与调试输出', '逐项消融开关 (--no-perspective-correct 等)'],
      color: COLORS.TEAL,
    },
    {
      tag: 'FRONTEND B',
      title: 'SDL2 原生桌面查看器',
      path: 'src/viewer/main.cpp',
      pts: ['仅用 SDL_UpdateTexture 贴入 CPU RGBA8 帧', '交互拖拽降采至 ≤440px，松手 180ms 升清', 'M1 上 640×640 耗时 41–46 ms (约 22 FPS)'],
      color: COLORS.BLUE,
    },
    {
      tag: 'FRONTEND C',
      title: 'WASM + Canvas 2D 工作台',
      path: 'src/web/wasm_bridge.cpp',
      pts: ['C++17 编译为 WebAssembly 在浏览器 CPU 演算', '仅通过 ctx.putImageData 上屏，零 WebGL', '集成 X-Ray 剖切、卷帘实验与交互看板'],
      color: COLORS.CORAL,
    },
  ];

  const pulseProgress = (frame % 90) / 90;

  return (
    <EditorialStage theme="paper" chapter={SCENE_RANGES.s02.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          top: 86,
          left: 88,
          right: 88,
          bottom: 148,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* Title Row */}
        <div style={{ opacity: headerSpr }}>
          <h2
            style={{
              margin: 0,
              fontFamily: FONTS.SERIF,
              fontSize: 42,
              fontWeight: 700,
              color: COLORS.INK,
            }}
          >
            「一核三端」纯 CPU 软光栅架构
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 19, color: COLORS.GRAY }}>
            100% 运算由 C++17 核心完成，前端仅承担像素缓冲区展示（Zero GPU Triangle Draw Calls）
          </p>
        </div>

        {/* Core Pipeline Horizontal Flow */}
        <div style={{ position: 'relative', marginTop: 4 }}>
          <div
            style={{
              fontFamily: FONTS.MONO,
              fontSize: 13.5,
              color: COLORS.BLUE,
              fontWeight: 700,
              letterSpacing: '0.08em',
              marginBottom: 10,
            }}
          >
            SHARED C++17 CORE · src/core/
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 26, position: 'relative' }}>
            {stages.map((st, idx) => {
              const spr = spring({ frame: frame - 15 - idx * 14, fps, config: { damping: 20, stiffness: 110 } });
              return (
                <div
                  key={st.idx}
                  style={{
                    backgroundColor: COLORS.PAPER_ALT,
                    border: `1.5px solid ${idx === 1 || idx === 2 ? COLORS.BLUE : COLORS.RULE}`,
                    borderRadius: 6,
                    padding: '16px 20px',
                    opacity: spr,
                    transform: `translateY(${(1 - spr) * 18}px)`,
                    position: 'relative',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontFamily: FONTS.MONO, fontSize: 14, fontWeight: 700, color: COLORS.BLUE }}>
                      STAGE {st.idx}
                    </span>
                    <span style={{ fontFamily: FONTS.MONO, fontSize: 12.5, color: COLORS.MUTED }}>{st.file}</span>
                  </div>
                  <div style={{ fontSize: 21, fontWeight: 700, color: COLORS.INK, marginBottom: 8 }}>{st.name}</div>
                  <div style={{ fontSize: 15, lineHeight: 1.55, color: COLORS.GRAY }}>{st.detail}</div>
                </div>
              );
            })}
          </div>

          {/* Animated SVG Connector Pulses between stages and down to frontends */}
          <svg
            width={1744}
            height={66}
            viewBox="0 0 1744 88"
            style={{ display: 'block', marginTop: 2 }}
          >
            {/* Horizontal core bus */}
            <line x1="210" y1="22" x2="1534" y2="22" stroke={COLORS.RULE} strokeWidth="2" />
            <circle cx={210 + pulseProgress * 1324} cy="22" r="5" fill={COLORS.BLUE} />
            {/* Drops from 4 stages to bus */}
            {[202, 646, 1094, 1542].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="22" stroke={COLORS.BLUE} strokeWidth="1.8" />
            ))}
            {/* Bus down to 3 frontends */}
            {[280, 872, 1464].map((x, idx) => {
              const p = interpolate(frame, [95 + idx * 14, 130 + idx * 14], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              return (
                <g key={x} opacity={p}>
                  <line x1={x} y1="22" x2={x} y2="78" stroke={COLORS.BLUE} strokeWidth="2" />
                  <polygon points={`${x},84 ${x - 5},73 ${x + 5},73`} fill={COLORS.BLUE} />
                </g>
              );
            })}
            <rect x="692" y="8" width="360" height="28" rx="14" fill={COLORS.TINT} stroke={COLORS.BLUE} strokeWidth="1.2" />
            <text x="872" y="27" textAnchor="middle" fill={COLORS.BLUE} fontFamily={FONTS.MONO} fontSize="13.5" fontWeight="700">
              CPU RGBA8 Framebuffer · 逐像素输出
            </text>
          </svg>
        </div>

        {/* Three Frontends Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 28 }}>
          {frontends.map((fe, idx) => {
            const spr = spring({ frame: frame - 105 - idx * 18, fps, config: { damping: 20, stiffness: 100 } });
            return (
              <div
                key={fe.tag}
                style={{
                  backgroundColor: COLORS.PAPER_ALT,
                  border: `1.5px solid ${COLORS.RULE}`,
                  borderTop: `3.5px solid ${fe.color}`,
                  borderRadius: 6,
                  padding: '22px 24px',
                  opacity: spr,
                  transform: `translateY(${(1 - spr) * 20}px)`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: FONTS.MONO, fontSize: 13, fontWeight: 700, color: fe.color }}>
                    {fe.tag}
                  </span>
                  <span style={{ fontFamily: FONTS.MONO, fontSize: 13, color: COLORS.MUTED }}>{fe.path}</span>
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, color: COLORS.INK, margin: '8px 0 14px' }}>
                  {fe.title}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {fe.pts.map((pt) => (
                    <div key={pt} style={{ fontSize: 15.5, color: COLORS.GRAY, lineHeight: 1.45, display: 'flex', gap: 8 }}>
                      <span style={{ color: fe.color, fontWeight: 700 }}>·</span>
                      <span>{pt}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </EditorialStage>
  );
};
