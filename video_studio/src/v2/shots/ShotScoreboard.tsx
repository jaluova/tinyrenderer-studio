import React from 'react';
import { useCurrentFrame } from 'remotion';
import { METRICS } from '../../data/metrics';
import { Hud } from '../components/Hud';
import { ShotShell } from '../components/ShotShell';
import { Stamp } from '../components/Stamp';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

const REMESH = METRICS.find((r) => r.model_variant === 'helmet_remesh_coarse_uvproj')!;
const QEM = METRICS.find((r) => r.model_variant === 'helmet_qem_matched')!;

const ROWS = [
  {
    name: '双向几何误差 (Hausdorff RMS ↓)',
    remesh: REMESH.hausdorff_rms_units.toFixed(6),
    qem: QEM.hausdorff_rms_units.toFixed(6),
    winner: 'qem' as const,
    start: 40,
    badge: '4.5×',
  },
  {
    name: 'UV 错位面片 (>10px ↓)',
    remesh: `${REMESH.uv_corrupt_pct?.toFixed(2)}%`,
    qem: `${QEM.uv_corrupt_pct?.toFixed(2)}%`,
    winner: 'qem' as const,
    start: 80,
  },
  {
    name: '单帧纯 CPU 耗时 (1024px ↓)',
    remesh: `${REMESH.render_time_1024_1x_ms.toFixed(2)} ms`,
    qem: `${QEM.render_time_1024_1x_ms.toFixed(2)} ms`,
    winner: 'qem' as const,
    start: 120,
  },
  {
    name: '平均最小内角 (几何规则度 ↑)',
    remesh: `${REMESH.min_angle_mean_deg.toFixed(2)}°`,
    qem: `${QEM.min_angle_mean_deg.toFixed(2)}°`,
    winner: 'remesh' as const,
    start: 160,
  },
];

const SUBS: SubtitleCue[] = [
  { start: 18, end: 232, text: '规则度输了，但几何误差低 4.5 倍，保真度大胜。' },
];

export const ShotScoreboard: React.FC = () => {
  const frame = useCurrentFrame(); // 0..240
  const hdrP = crispSpring(frame, 8);
  const punchP = crispSpring(frame, 52);

  return (
    <ShotShell dur={240} theme="dark" pushEnd={1.03}>
      <div
        style={{
          position: 'absolute',
          left: 140,
          right: 140,
          top: 132,
          bottom: 130,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        {/* Header Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '2.1fr 1fr 1fr 0.9fr',
            alignItems: 'end',
            paddingBottom: 22,
            borderBottom: `1.5px solid rgba(236, 232, 223, 0.22)`,
            opacity: hdrP,
          }}
        >
          <div style={{ fontFamily: V2_FONTS.SERIF, fontSize: 38, fontWeight: 700, color: V2_COLORS.ink }}>
            10,796 面指标计分板
          </div>
          <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 16, color: V2_COLORS.muted, textAlign: 'right' }}>
            重网格 2.6%
          </div>
          <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 16, color: V2_COLORS.teal, textAlign: 'right', fontWeight: 700 }}>
            纹理感知 QEM
          </div>
          <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 14, color: V2_COLORS.muted, textAlign: 'right' }}>
            胜方
          </div>
        </div>

        {/* 4 Metric Rows appearing cleanly on beats 40, 80, 120, 160 */}
        {ROWS.map((row, idx) => {
          const p = crispSpring(frame, row.start);
          const isRemeshWin = row.winner === 'remesh';
          const winColor = isRemeshWin ? V2_COLORS.warn : V2_COLORS.teal;

          return (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: '2.1fr 1fr 1fr 0.9fr',
                alignItems: 'center',
                padding: '28px 0',
                borderBottom: '1px solid rgba(236, 232, 223, 0.1)',
                opacity: p,
                transform: `translateY(${(1 - p) * 16}px)`,
              }}
            >
              <div style={{ fontFamily: V2_FONTS.SANS, fontSize: 24, color: V2_COLORS.ink }}>
                {row.name}
              </div>

              <div
                style={{
                  fontFamily: V2_FONTS.MONO,
                  fontSize: 28,
                  fontWeight: isRemeshWin ? 700 : 400,
                  fontVariantNumeric: 'tabular-nums',
                  color: isRemeshWin ? V2_COLORS.warn : V2_COLORS.muted,
                  textAlign: 'right',
                }}
              >
                {row.remesh}
              </div>

              <div
                style={{
                  fontFamily: V2_FONTS.MONO,
                  fontSize: 30,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color: !isRemeshWin ? V2_COLORS.teal : V2_COLORS.muted,
                  textAlign: 'right',
                }}
              >
                {row.qem}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10 }}>
                {row.badge && frame >= 52 && (
                  <span
                    style={{
                      fontFamily: V2_FONTS.SERIF,
                      fontSize: 34,
                      fontWeight: 800,
                      color: V2_COLORS.teal,
                      transform: `scale(${1.35 - 0.35 * punchP})`,
                      display: 'inline-block',
                    }}
                  >
                    {row.badge}
                  </span>
                )}
                <span
                  style={{
                    fontFamily: V2_FONTS.MONO,
                    fontSize: 15,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: winColor,
                  }}
                >
                  {isRemeshWin ? '重网格胜' : 'QEM 胜'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ position: 'absolute', right: 88, bottom: 112 }}>
        <Stamp text="见报告 表 1" startFrame={180} color={V2_COLORS.teal} rotateDeg={-3} />
      </div>

      <Hud levelText="SCOREBOARD · METRICS.CSV" cpuMsText="10,796 TRIS MATCHED" delay={0} />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
