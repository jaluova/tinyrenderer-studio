import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { SplitCurtain } from '../components/SplitCurtain';
import telemetry from '../data/telemetry.json';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 0, end: 185, text: '三路同步纯 CPU 旋转：中路重网格虽将最小内角升至 36.1°，但原生拓扑翻转造成 30.12% 面贴图严重撕裂。' },
  { start: 185, end: 320, text: '右路保纹理 QEM 即使面数压缩近 30% 至 10,796 面，全息标线与金属划痕仍高度还原。' },
  { start: 320, end: 555, text: '同为 10,796 面公平对决：局部放大下，重网格在平直区浪费顶点数导致倒角变虚，QEM 则精准保住棱边。' },
];

export const Scene09_ThreeWayShowdown: React.FC = () => {
  const frame = useCurrentFrame(); // 0..560
  // 0..320: 3-Way Synchronized CPU Turntable (10.7s)
  // 320..560: Matched 10,796-tri Split Curtain + Zoom Loupe (8.0s)

  if (frame < 320) {
    const turnLen = telemetry.three_way.length; // 72
    const idx = Math.floor((frame / 320) * turnLen * 1.5) % turnLen;
    const padded = String(idx).padStart(3, '0');
    const row = telemetry.three_way[idx];

    const cols = [
      {
        title: '1. 原版基准 (Baseline)',
        file: `orig_${padded}.png`,
        accent: COLORS.DARK_BLUE,
        stats: ['15,452 面 · minAng 23.29°', `AR 4.85 · H_rms 0 · UV偏移 0%`, `当前帧耗时 ${row.orig_ms.toFixed(1)} ms`],
      },
      {
        title: '2. 各向同性重网格 (Raw UV)',
        file: `raw_${padded}.png`,
        accent: COLORS.DARK_CORAL,
        stats: ['15,331 面 · minAng 36.10° ↑', 'AR 1.97 ↓ · H_rms 0.003188', '面片 UV 严重偏移 30.12% ⚠'],
      },
      {
        title: '3. 保纹理 QEM (10.8k 预算)',
        file: `qem_${padded}.png`,
        accent: COLORS.DARK_TEAL,
        stats: ['10,796 面 (-30%) · minAng 25.34°', 'H_rms 0.001188 · UV偏移 2.45%', `当前帧耗时 ${row.qem_ms.toFixed(1)} ms`],
      },
    ];

    return (
      <EditorialStage theme="dark" chapter={SCENE_RANGES.s09.act} subtitles={SUBS}>
        <div
          style={{
            position: 'absolute',
            top: 96,
            left: 88,
            right: 88,
            bottom: 112,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2 style={{ margin: 0, fontFamily: FONTS.SERIF, fontSize: 38, color: COLORS.DARK_INK }}>
              三路纯 CPU 同步旋转对照 · Yaw {row.yaw.toFixed(0)}°
            </h2>
            <span style={{ fontFamily: FONTS.MONO, fontSize: 15, color: COLORS.DARK_GRAY }}>
              观察面罩青色全息圆环、碳纤维纹理与倒角反光差异
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 30 }}>
            {cols.map((c) => (
              <div
                key={c.title}
                style={{
                  backgroundColor: COLORS.DARK_SURFACE,
                  border: `1.5px solid ${COLORS.DARK_RULE}`,
                  borderTop: `3px solid ${c.accent}`,
                  borderRadius: 6,
                  padding: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ fontSize: 20, fontWeight: 700, color: c.accent }}>{c.title}</div>
                <Img
                  src={staticFile(`media/turntable_3way/${c.file}`)}
                  style={{ width: '100%', height: 470, objectFit: 'cover', borderRadius: 4, backgroundColor: '#0E1117' }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontFamily: FONTS.MONO, fontSize: 14.5, color: COLORS.DARK_INK }}>
                  {c.stats.map((s) => (
                    <div key={s}>{s}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </EditorialStage>
    );
  }

  // Sub-phase B (320..560): Matched 10,796-triangle fair split-curtain + visor bevel zoom loupe
  const local = frame - 320;
  const split =
    local < 110
      ? interpolate(local, [10, 110], [0.22, 0.80], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : interpolate(local, [110, 195], [0.80, 0.48], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <EditorialStage theme="dark" chapter={SCENE_RANGES.s09.act} subtitles={SUBS}>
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
          leftSrc={staticFile('media/stills/helmet_remesh_coarse_uvproj/shaded.png')}
          rightSrc={staticFile('media/stills/helmet_qem_matched/shaded.png')}
          leftLabel="轻量重网格 2.6% (10,796 面)"
          rightLabel="保纹理 QEM (10,796 面)"
          split={split}
          size={640}
          theme="dark"
          leftAccent={COLORS.DARK_CORAL}
          rightAccent={COLORS.DARK_TEAL}
          loupe={{ cx: 0.44, cy: 0.44, zoom: 2.6, radius: 118, posX: 492, posY: 492, side: 'split' }}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontFamily: FONTS.MONO, fontSize: 14.5, color: COLORS.DARK_TEAL, fontWeight: 700 }}>
            LOCKED BUDGET · EXACTLY 10,796 TRIANGLES
          </div>
          <h2 style={{ margin: 0, fontFamily: FONTS.SERIF, fontSize: 40, lineHeight: 1.25, color: COLORS.DARK_INK }}>
            同面数预算对决：<br />各向同性重网格 vs 保纹理 QEM
          </h2>

          <div
            style={{
              backgroundColor: COLORS.DARK_SURFACE,
              border: `1px solid ${COLORS.DARK_RULE}`,
              borderRadius: 6,
              padding: '22px 26px',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 20,
            }}
          >
            <div>
              <div style={{ fontSize: 14, color: COLORS.DARK_GRAY }}>双向 Hausdorff RMS ↓</div>
              <div style={{ fontFamily: FONTS.MONO, fontSize: 28, fontWeight: 700, color: COLORS.DARK_TEAL, marginTop: 6 }}>
                0.001188 <span style={{ fontSize: 16, color: COLORS.DARK_GRAY }}>vs 0.005389</span>
              </div>
              <div style={{ fontSize: 14, color: COLORS.DARK_TEAL, marginTop: 4 }}>QEM 几何误差低 4.5 倍</div>
            </div>
            <div>
              <div style={{ fontSize: 14, color: COLORS.DARK_GRAY }}>1024px CPU 耗时 ↓</div>
              <div style={{ fontFamily: FONTS.MONO, fontSize: 28, fontWeight: 700, color: COLORS.DARK_INK, marginTop: 6 }}>
                88.81 ms <span style={{ fontSize: 16, color: COLORS.DARK_GRAY }}>vs 92.30 ms</span>
              </div>
              <div style={{ fontSize: 14, color: COLORS.DARK_GRAY, marginTop: 4 }}>高长宽比不拖慢光栅器</div>
            </div>
          </div>

          <div style={{ fontSize: 18, lineHeight: 1.6, color: COLORS.DARK_GRAY }}>
            重网格在平直区域均匀打碎面片（长宽比 2.39），却耗尽面数预算并磨圆棱角；QEM 保留平坦区狭长面（长宽比 5.90），集中预算保住高频倒角与纹理连续性（UV 偏移仅 2.45%）。
          </div>
        </div>
      </div>
    </EditorialStage>
  );
};
