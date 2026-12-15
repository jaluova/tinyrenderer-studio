import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { SplitCurtain } from '../components/SplitCurtain';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 0, end: 160, text: '数值消融一：关闭 1/w 透视校正后，大倾角棋盘格沿三角形对角线严重折弯；开启后恢复严格透视投影。' },
  { start: 160, end: 320, text: '数值消融二：关闭深度缓冲导致后绘制面片盲目覆盖前景；开启 [0,1] Z-Buffer 后交叉遮挡关系精确还原。' },
  { start: 320, end: 480, text: '数值消融三：近平面齐次裁剪将越界隧道由 10 个三角面精准剖分为 14 个，有效防止投影翻转与极值拉伸。' },
];

export const Scene06_NumericalEdgeCases: React.FC = () => {
  const frame = useCurrentFrame(); // 0..480 (3 beats x 160f)

  const step = frame < 160 ? 0 : frame < 320 ? 1 : 2;
  const local = frame - step * 160;
  // Smooth curtain sweep from 0.22 -> 0.82 -> 0.50
  const sweep =
    local < 75
      ? interpolate(local, [12, 75], [0.22, 0.82], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : interpolate(local, [75, 130], [0.82, 0.48], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const cases = [
    {
      idx: 'CASE 01 · 透视校正',
      title: '1/w 双曲深度插值 vs 屏幕仿射插值',
      leftSrc: staticFile('media/stills/edge_cases/q1_persp_on.png'),
      rightSrc: staticFile('media/stills/edge_cases/q1_persp_off.png'),
      leftLabel: '1/w 透视校正 ON',
      rightLabel: '屏幕仿射插值 OFF',
      flag: '--no-perspective-correct',
      bullets: [
        '当相机俯仰斜视延伸平面时，深度沿屏幕并不呈线性变化',
        '仿射插值会在两个三角形公共对角线处产生明显“折痕”畸变',
        '经 1/w 权重修正并乘以插值后的深度倒数 w 后，网格严格收敛至灭点',
      ],
    },
    {
      idx: 'CASE 02 · 深度缓冲',
      title: '[0, 1] 逐像素 Z-Buffer vs 盲目画家覆写',
      leftSrc: staticFile('media/stills/edge_cases/q2_zbuf_on.png'),
      rightSrc: staticFile('media/stills/edge_cases/q2_zbuf_off.png'),
      leftLabel: 'Z-Buffer 开启 ON',
      rightLabel: 'Z-Buffer 关闭 OFF',
      flag: '--no-zbuffer',
      bullets: [
        '两块空间相互贯穿的彩色平面无法靠简单的面片整体排序解决遮挡',
        '关闭深度测试时，后绘制物体完全覆盖前景，交叉缝隙彻底消失',
        '逐像素比较 NDC 深度值并写回帧缓冲，交线清晰锐利无穿帮',
      ],
    },
    {
      idx: 'CASE 03 · 齐次裁剪',
      title: '近平面齐次空间剖分：w ≥ 10⁻⁴ 与 z + w ≥ 0',
      leftSrc: staticFile('media/stills/edge_cases/q3_clip_checker.png'),
      rightSrc: staticFile('media/stills/edge_cases/q3_clip_wire.png'),
      leftLabel: '棋盘格着色（近平面裁剪后）',
      rightLabel: '线框剖分（10 面 → 14 面）',
      flag: 'z_c + w_c >= 0',
      bullets: [
        '长方体隧道直接穿过近裁剪面 (z_near = 0.1)，产生跨界长边',
        '若不裁剪直接透视除法，位于相机后方的顶点将触发符号反转与极值飞线',
        '沿四维齐次平面先剖分出新顶点，原 10 面精准增生为 14 面且拓扑无缝',
      ],
    },
  ];

  const c = cases[step];

  return (
    <EditorialStage theme="paper" chapter={SCENE_RANGES.s06.act} subtitles={SUBS}>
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
          split={step === 2 ? 0.5 : sweep}
          size={620}
          theme="paper"
          leftAccent={COLORS.TEAL}
          rightAccent={step === 2 ? COLORS.BLUE : COLORS.CORAL}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', gap: 12 }}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                style={{
                  padding: '6px 14px',
                  borderRadius: 4,
                  fontFamily: FONTS.MONO,
                  fontSize: 13.5,
                  fontWeight: 700,
                  backgroundColor: i === step ? COLORS.BLUE : COLORS.PAPER_ALT,
                  color: i === step ? '#FFFFFF' : COLORS.GRAY,
                  border: `1px solid ${i === step ? COLORS.BLUE : COLORS.RULE}`,
                }}
              >
                0{i + 1}
              </div>
            ))}
          </div>

          <div style={{ fontFamily: FONTS.MONO, fontSize: 15, color: COLORS.BLUE, fontWeight: 700 }}>
            {c.idx} &nbsp;·&nbsp; 开关：{c.flag}
          </div>

          <h2
            style={{
              margin: 0,
              fontFamily: FONTS.SERIF,
              fontSize: 38,
              lineHeight: 1.25,
              color: COLORS.INK,
            }}
          >
            {c.title}
          </h2>

          <div
            style={{
              backgroundColor: COLORS.PAPER_ALT,
              border: `1.5px solid ${COLORS.RULE}`,
              borderRadius: 6,
              padding: '24px 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {c.bullets.map((b, bi) => (
              <div key={b} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <span
                  style={{
                    fontFamily: FONTS.MONO,
                    fontSize: 14,
                    fontWeight: 700,
                    color: COLORS.BLUE,
                    marginTop: 4,
                  }}
                >
                  0{bi + 1}
                </span>
                <span style={{ fontSize: 19, lineHeight: 1.55, color: COLORS.INK }}>{b}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </EditorialStage>
  );
};
