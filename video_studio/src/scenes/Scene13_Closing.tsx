import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 8, end: 280, text: '全部源码、实验脚本、10 组定量指标、测试报告与在线工作台均已开放验证 · 感谢观看。' },
];

export const Scene13_Closing: React.FC = () => {
  const frame = useCurrentFrame(); // 0..360
  const { fps } = useVideoConfig();

  const titleSpr = spring({ frame: frame - 8, fps, config: { damping: 20, stiffness: 100 } });
  const colsOp = interpolate(frame, [28, 72], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [305, 355], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const columns = [
    {
      tag: '01 · 纯 CPU 工程闭环',
      items: [
        'C++17 零第三方图形 API 渲染核心',
        '1/w 透视插值 + w ≥ 10⁻⁴ 齐次近裁剪',
        'Gram-Schmidt TBN 法线 + 2×2 SSAA',
        'CLI + SDL2 + WASM Canvas 2D 三端复用',
      ],
    },
    {
      tag: '02 · 核心实验定量结论',
      items: [
        '10,796 面预算：QEM 误差比均匀重网格低 4.5 倍',
        '同岛重心重投影将严重 UV 漂移 30.12% → 6.18%',
        'QEM 10.8k CPU 耗时 88.81 ms 更快于重网格 92.30 ms',
        'Apollo LM CAD：QEM 少 35.4% 面数误差仍更低',
      ],
    },
    {
      tag: '03 · 资产授权与一键复现',
      items: [
        'Damaged Helmet · Khronos glTF-Sample (CC-BY 4.0)',
        'Apollo LM · NASA 3D Resources (Public Domain)',
        'cmake -S src -B build && cmake --build build -j',
        'bash scripts/package.sh 干净封包交付验证',
      ],
    },
  ];

  return (
    <EditorialStage theme="paper" chapter={SCENE_RANGES.s13.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          top: 108,
          left: 88,
          right: 88,
          bottom: 112,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: fadeOut,
        }}
      >
        {/* Top Summary Header */}
        <div style={{ opacity: titleSpr, transform: `translateY(${(1 - titleSpr) * 18}px)` }}>
          <div style={{ fontFamily: FONTS.MONO, fontSize: 15, color: COLORS.BLUE, fontWeight: 700, letterSpacing: '0.1em' }}>
            TINYRENDERER · REPRODUCIBLE & VERIFIED
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 12 }}>
            <h1 style={{ margin: 0, fontFamily: FONTS.SERIF, fontSize: 54, color: COLORS.INK }}>
              从三角网格到 TinyRenderer
            </h1>
            <div
              style={{
                padding: '12px 24px',
                backgroundColor: COLORS.TINT,
                border: `1.5px solid ${COLORS.BLUE}`,
                borderRadius: 6,
                fontFamily: FONTS.MONO,
                fontSize: 22,
                fontWeight: 700,
                color: COLORS.BLUE,
              }}
            >
              在线体验：https://cg.alpharho.top/
            </div>
          </div>
        </div>

        <div style={{ height: 1.5, backgroundColor: COLORS.RULE }} />

        {/* Three Clean Editorial Columns */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 32,
            opacity: colsOp,
          }}
        >
          {columns.map((col) => (
            <div
              key={col.tag}
              style={{
                backgroundColor: COLORS.PAPER_ALT,
                border: `1.5px solid ${COLORS.RULE}`,
                borderTop: `3px solid ${COLORS.BLUE}`,
                borderRadius: 6,
                padding: '24px 26px',
              }}
            >
              <div style={{ fontFamily: FONTS.MONO, fontSize: 15, fontWeight: 700, color: COLORS.BLUE, marginBottom: 16 }}>
                {col.tag}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                {col.items.map((it) => (
                  <div key={it} style={{ fontSize: 17, lineHeight: 1.48, color: COLORS.INK, display: 'flex', gap: 10 }}>
                    <span style={{ color: COLORS.BLUE, fontWeight: 700 }}>·</span>
                    <span>{it}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: FONTS.MONO,
            fontSize: 14.5,
            color: COLORS.GRAY,
            borderTop: `1px solid ${COLORS.RULE_FAINT}`,
            paddingTop: 14,
          }}
        >
          <span>TinyRenderer · Pure-CPU Software Rasterizer</span>
          <span>Zero OpenGL / Vulkan / WebGL · Pure CPU C++17</span>
        </div>
      </div>
    </EditorialStage>
  );
};
