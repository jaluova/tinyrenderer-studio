import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 10, end: 150, text: '不依赖 OpenGL、Vulkan 或 WebGL，使用 C++17 在 CPU 上从零编写三角形软件光栅化核心。' },
  { start: 150, end: 295, text: '从数学投影、齐次裁剪到切线空间材质着色，并定量评估网格规则度与视觉保真度的真实关系。' },
];

export const Scene01_Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleSpr = spring({ frame: frame - 8, fps, config: { damping: 20, stiffness: 100 } });
  const plateSpr = spring({ frame: frame - 22, fps, config: { damping: 22, stiffness: 90 } });
  const ruleW = interpolate(frame, [16, 60], [0, 740], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const statsOp = interpolate(frame, [42, 72], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const specs = [
    { num: '15,452', unit: '三角面片', sub: 'Khronos Damaged Helmet' },
    { num: '5 通道', unit: 'PBR 贴图', sub: 'Albedo · Normal · Emissive · AO · MR' },
    { num: '0 API', unit: '纯 CPU 计算', sub: 'Zero OpenGL / DirectX / WebGL' },
  ];

  return (
    <EditorialStage theme="paper" chapter={SCENE_RANGES.s01.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          top: 108,
          bottom: 112,
          left: 88,
          right: 88,
          display: 'grid',
          gridTemplateColumns: '1.12fr 0.88fr',
          gap: 68,
          alignItems: 'center',
        }}
      >
        {/* Left Editorial Typography Block */}
        <div>
          <div
            style={{
              fontFamily: FONTS.MONO,
              fontSize: 16,
              letterSpacing: '0.14em',
              color: COLORS.BLUE,
              fontWeight: 600,
              marginBottom: 20,
              opacity: titleSpr,
            }}
          >
            COMPUTER GRAPHICS · FINAL PROJECT
          </div>

          <h1
            style={{
              margin: 0,
              fontFamily: FONTS.SERIF,
              fontSize: 76,
              lineHeight: 1.12,
              fontWeight: 700,
              color: COLORS.INK,
              letterSpacing: '-0.02em',
              transform: `translateY(${(1 - titleSpr) * 24}px)`,
              opacity: titleSpr,
            }}
          >
            TinyRenderer
          </h1>

          <div
            style={{
              marginTop: 18,
              fontFamily: FONTS.SERIF,
              fontSize: 34,
              lineHeight: 1.4,
              fontWeight: 600,
              color: COLORS.GRAY,
              opacity: titleSpr,
              transform: `translateY(${(1 - titleSpr) * 18}px)`,
            }}
          >
            纯 CPU 三角网格软件光栅化与<br />网格处理视觉保真度定量评估
          </div>

          <div
            style={{
              marginTop: 32,
              height: 1.5,
              width: ruleW,
              backgroundColor: COLORS.BLUE,
            }}
          />

          <div
            style={{
              marginTop: 34,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 28,
              opacity: statsOp,
            }}
          >
            {specs.map((s) => (
              <div
                key={s.num}
                style={{
                  borderTop: `1px solid ${COLORS.RULE}`,
                  paddingTop: 14,
                }}
              >
                <div
                  style={{
                    fontFamily: FONTS.MONO,
                    fontSize: 30,
                    fontWeight: 700,
                    color: COLORS.BLUE,
                  }}
                >
                  {s.num}
                </div>
                <div style={{ fontSize: 18, fontWeight: 600, color: COLORS.INK, marginTop: 4 }}>
                  {s.unit}
                </div>
                <div style={{ fontSize: 13.5, color: COLORS.GRAY, marginTop: 4, lineHeight: 1.35 }}>
                  {s.sub}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Editorial Darkroom Specimen Plate */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            opacity: plateSpr,
            transform: `translateY(${(1 - plateSpr) * 28}px)`,
          }}
        >
          <div
            style={{
              width: 590,
              backgroundColor: COLORS.DARK_BG,
              padding: 18,
              borderRadius: 6,
              border: `1px solid ${COLORS.INK}`,
              boxShadow: '0 24px 56px rgba(17, 24, 39, 0.16)',
            }}
          >
            <Img
              src={staticFile('media/stills/final_render.png')}
              style={{ width: '100%', height: 554, objectFit: 'cover', display: 'block', borderRadius: 3 }}
            />
            <div
              style={{
                marginTop: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                color: COLORS.DARK_GRAY,
                fontFamily: FONTS.MONO,
                fontSize: 13.5,
              }}
            >
              <span>FIG 1.0 · CPU 1024×1024 · 2×2 SSAA</span>
              <span style={{ color: COLORS.DARK_TEAL }}>Blinn-Phong + TBN Normal</span>
            </div>
          </div>
        </div>
      </div>
    </EditorialStage>
  );
};
