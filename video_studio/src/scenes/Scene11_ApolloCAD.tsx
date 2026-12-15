import React from 'react';
import { interpolate, staticFile, useCurrentFrame } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { SplitCurtain } from '../components/SplitCurtain';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 0, end: 220, text: '跨资产 CAD 泛化验证：在 NASA 阿波罗登月舱 (97,588 面) 上进一步对比两种策略对硬折边的保护能力。' },
  { start: 220, end: 435, text: 'QEM 仅用 29,999 面就比 46,467 面的重网格少 35.4% 面数，却仍取得更低的几何 RMS 误差 (0.003395)。' },
];

export const Scene11_ApolloCAD: React.FC = () => {
  const frame = useCurrentFrame(); // 0..440
  const showWire = frame >= 220;
  const local = showWire ? frame - 220 : frame;

  const split =
    local < 95
      ? interpolate(local, [10, 95], [0.20, 0.80], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : interpolate(local, [95, 175], [0.80, 0.50], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const pass = showWire ? 'wireframe_overlay' : 'shaded';

  return (
    <EditorialStage theme="dark" chapter={SCENE_RANGES.s11.act} subtitles={SUBS}>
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
          leftSrc={staticFile(`media/stills/apollo_remesh_1.5pct/${pass}.png`)}
          rightSrc={staticFile(`media/stills/apollo_qem_30k/${pass}.png`)}
          leftLabel="各向同性重网格 1.5% (46,467 面)"
          rightLabel="保硬边 QEM (29,999 面)"
          split={split}
          size={640}
          theme="dark"
          leftAccent={COLORS.DARK_CORAL}
          rightAccent={COLORS.DARK_TEAL}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ fontFamily: FONTS.MONO, fontSize: 14.5, color: COLORS.DARK_BLUE, fontWeight: 700 }}>
            NASA APOLLO LUNAR MODULE · PUBLIC DOMAIN CAD ({showWire ? '线框拓扑视图' : '多材质着色视图'})
          </div>

          <h2 style={{ margin: 0, fontFamily: FONTS.SERIF, fontSize: 40, lineHeight: 1.25, color: COLORS.DARK_INK }}>
            多材质硬表面 CAD：<br />长宽比 24.5 反而保住天线与梯架
          </h2>

          <div
            style={{
              backgroundColor: COLORS.DARK_SURFACE,
              border: `1px solid ${COLORS.DARK_RULE}`,
              borderRadius: 6,
              padding: '20px 24px',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: FONTS.MONO, fontSize: 16 }}>
              <thead>
                <tr style={{ color: COLORS.DARK_GRAY, borderBottom: `1px solid ${COLORS.DARK_RULE}`, textAlign: 'left' }}>
                  <th style={{ paddingBottom: 10 }}>资产版本</th>
                  <th style={{ paddingBottom: 10 }}>三角面数</th>
                  <th style={{ paddingBottom: 10 }}>长宽比</th>
                  <th style={{ paddingBottom: 10 }}>Hausdorff RMS ↓</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: `1px solid ${COLORS.DARK_RULE}` }}>
                  <td style={{ padding: '12px 0', color: COLORS.DARK_INK }}>原版 CAD</td>
                  <td style={{ color: COLORS.DARK_INK }}>97,588</td>
                  <td style={{ color: COLORS.DARK_INK }}>13.15</td>
                  <td style={{ color: COLORS.DARK_GRAY }}>基准 0.000000</td>
                </tr>
                <tr style={{ borderBottom: `1px solid ${COLORS.DARK_RULE}` }}>
                  <td style={{ padding: '12px 0', color: COLORS.DARK_CORAL }}>重网格 1.5%</td>
                  <td style={{ color: COLORS.DARK_CORAL }}>46,467</td>
                  <td style={{ color: COLORS.DARK_CORAL }}>6.40 ↓</td>
                  <td style={{ color: COLORS.DARK_CORAL }}>0.005211</td>
                </tr>
                <tr>
                  <td style={{ padding: '12px 0', color: COLORS.DARK_TEAL, fontWeight: 700 }}>QEM 30k</td>
                  <td style={{ color: COLORS.DARK_TEAL, fontWeight: 700 }}>29,999 (−35.4%)</td>
                  <td style={{ color: COLORS.DARK_TEAL }}>24.54</td>
                  <td style={{ color: COLORS.DARK_TEAL, fontWeight: 700 }}>0.003395</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ fontSize: 18, lineHeight: 1.6, color: COLORS.DARK_GRAY }}>
            太阳能板与梯杆天然需要大长宽比窄长三角面沿硬折边延伸；重网格强行均化尺寸导致窄杆断裂，而 QEM 在少用 1.6 万余面的情况下仍获得更低几何误差。
          </div>
        </div>
      </div>
    </EditorialStage>
  );
};
