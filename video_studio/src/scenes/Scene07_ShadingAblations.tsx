import React from 'react';
import { interpolate, staticFile, useCurrentFrame } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { SplitCurtain } from '../components/SplitCurtain';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 0, end: 220, text: '着色消融一：关闭切线空间法线贴图后，头盔表面刮痕、碳纤维蜂窝与机加工槽细节瞬间抹平。' },
  { start: 220, end: 430, text: '着色消融二：将最近邻点采样升级为双线性纹理插值后，3.0× 放大镜下斜向锯齿颗粒感平滑消除。' },
  { start: 430, end: 640, text: '纹理坐标约定三：若未执行 Wavefront OBJ v 轴翻转 (1 − v)，整套贴图将发生颠倒错位。' },
];

export const Scene07_ShadingAblations: React.FC = () => {
  const frame = useCurrentFrame(); // 0..640

  const step = frame < 220 ? 0 : frame < 430 ? 1 : 2;
  const local = step === 0 ? frame : step === 1 ? frame - 220 : frame - 430;
  const segLen = step === 0 ? 220 : 210;

  const sweep =
    local < segLen * 0.45
      ? interpolate(local, [12, segLen * 0.45], [0.22, 0.80], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : interpolate(local, [segLen * 0.45, segLen * 0.82], [0.80, 0.50], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const configs = [
    {
      tag: 'ABLATION 01 · TBN 法线贴图',
      title: '零额外几何顶点下的微表面凹凸重建',
      leftSrc: staticFile('media/stills/helmet_original/shaded.png'),
      rightSrc: staticFile('media/stills/edge_cases/helmet_no_normalmap.png'),
      leftLabel: 'TBN 法线贴图 ON',
      rightLabel: 'TBN 法线贴图 OFF',
      notes: [
        '左右完全相同的 15,452 个三角面片，无任何几何细分差异',
        '加载模型时以 Gram-Schmidt 对每顶点切线执行正交化并随背面剔除对称变换',
        '局部放大区清晰展现碳纤维蜂窝纹理与面罩边框倒角反光变化',
      ],
      loupe: { cx: 0.48, cy: 0.48, zoom: 2.5, radius: 112, posX: 500, posY: 500, side: 'split' as const },
    },
    {
      tag: 'ABLATION 02 · 纹理采样滤波',
      title: '双线性 4 纹素插值 vs 最近邻点采样',
      leftSrc: staticFile('media/stills/edge_cases/helmet_filter_bilinear.png'),
      rightSrc: staticFile('media/stills/edge_cases/helmet_filter_nearest.png'),
      leftLabel: 'Bilinear 双线性滤波',
      rightLabel: 'Nearest 最近邻采样',
      notes: [
        '纹理放大区域或掠射视角下，最近邻采样会直接暴露离散纹素方块台阶',
        '双线性滤波对周边 2×2 邻域执行连续线性加权，同时平滑颜色与法线斜率',
        '局部放大镜清晰呈现双线性插值对全息微圆与斜向边沿的锯齿平滑效果',
      ],
      loupe: { cx: 0.36, cy: 0.52, zoom: 3.0, radius: 116, posX: 495, posY: 495, side: 'split' as const },
    },
    {
      tag: 'ABLATION 03 · OBJ 纹理 V 轴校正',
      title: '1 − v 坐标系对齐验证',
      leftSrc: staticFile('media/stills/edge_cases/q4_flipv_on.png'),
      rightSrc: staticFile('media/stills/edge_cases/q4_flipv_off.png'),
      leftLabel: '启用 1 − v 翻转 ON',
      rightLabel: '未翻转 OFF (错位)',
      notes: [
        'Wavefront OBJ 约定 UV 原点位于左下角，而常见图像解码存储原点在左上角',
        '若直接透传 v 坐标，面罩全息线与外壳贴花将上下颠倒并脱离机械边界',
        '默认启用 --flip-v 对齐纹素坐标，保证全部纹理岛严格复位',
      ],
      loupe: undefined,
    },
  ];

  const c = configs[step];

  return (
    <EditorialStage theme="dark" chapter={SCENE_RANGES.s07.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          top: 96,
          left: 88,
          right: 88,
          bottom: 112,
          display: 'grid',
          gridTemplateColumns: '640px 1fr',
          gap: 64,
          alignItems: 'center',
        }}
      >
        <SplitCurtain
          leftSrc={c.leftSrc}
          rightSrc={c.rightSrc}
          leftLabel={c.leftLabel}
          rightLabel={c.rightLabel}
          split={sweep}
          size={640}
          theme="dark"
          leftAccent={COLORS.DARK_TEAL}
          rightAccent={COLORS.DARK_CORAL}
          loupe={c.loupe}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                style={{
                  padding: '6px 14px',
                  borderRadius: 4,
                  fontFamily: FONTS.MONO,
                  fontSize: 13.5,
                  fontWeight: 700,
                  backgroundColor: i === step ? COLORS.DARK_BLUE : COLORS.DARK_SURFACE,
                  color: i === step ? '#0E1117' : COLORS.DARK_GRAY,
                  border: `1px solid ${i === step ? COLORS.DARK_BLUE : COLORS.DARK_RULE}`,
                }}
              >
                0{i + 1}
              </div>
            ))}
          </div>

          <div style={{ fontFamily: FONTS.MONO, fontSize: 14.5, color: COLORS.DARK_BLUE, fontWeight: 700 }}>
            {c.tag}
          </div>

          <h2 style={{ margin: 0, fontFamily: FONTS.SERIF, fontSize: 38, lineHeight: 1.25, color: COLORS.DARK_INK }}>
            {c.title}
          </h2>

          <div
            style={{
              backgroundColor: COLORS.DARK_SURFACE,
              border: `1px solid ${COLORS.DARK_RULE}`,
              borderRadius: 6,
              padding: '24px 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {c.notes.map((n, ni) => (
              <div key={n} style={{ display: 'flex', gap: 14 }}>
                <span style={{ fontFamily: FONTS.MONO, fontSize: 14, color: COLORS.DARK_TEAL, marginTop: 4 }}>
                  0{ni + 1}
                </span>
                <span style={{ fontSize: 18.5, lineHeight: 1.55, color: COLORS.DARK_INK }}>{n}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </EditorialStage>
  );
};
