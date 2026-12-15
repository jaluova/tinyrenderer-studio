import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { METRICS, MetricRow } from '../data/metrics';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 0, end: 270, text: '帕累托轨迹显示：均匀重网格虽向右拉升最小内角至 41.1°，几何误差却随面数削减陡增至 0.005389。' },
  { start: 270, end: 420, text: '提出的「连通 UV 岛一致重心重投影」将重网格严重漂移率从 30.12% 压低至 6.18%，降幅 79.5%。' },
  { start: 420, end: 560, text: '在 1024×1024 纯 CPU 光栅下，QEM 10.8k 耗时（88.81 ms）反而比同面数重网格（92.30 ms）更快。' },
];

export const Scene10_AnimatedAnalytics: React.FC = () => {
  const frame = useCurrentFrame(); // 0..560
  const { fps } = useVideoConfig();

  const headerSpr = spring({ frame, fps, config: { damping: 20 } });
  const trajProg = interpolate(frame, [20, 150], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const uvProg = interpolate(frame, [160, 290], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const timeProg = interpolate(frame, [280, 410], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  // Pareto chart mapping (minAngle 18..43 vs rms 0..0.0068)
  const PW = 900;
  const PH = 540;
  const pad = { l: 88, r: 36, t: 32, b: 64 };
  const gw = PW - pad.l - pad.r;
  const gh = PH - pad.t - pad.b;

  const sx = (ang: number) => pad.l + ((ang - 16) / (44 - 16)) * gw;
  const sy = (rms: number) => pad.t + gh - ((rms + 0.0004) / 0.0072) * gh;

  const byKey: Record<string, MetricRow> = Object.fromEntries(METRICS.map((m) => [m.model_variant, m]));

  const colorOf = (m: MetricRow) => {
    if (m.method === 'qem_with_texture') return COLORS.TEAL;
    if (m.method === 'isotropic_remesh') return COLORS.CORAL;
    if (m.method === 'isotropic_remesh+uv_reproj') return COLORS.BLUE;
    return COLORS.GRAY;
  };

  const buildCurve = (keys: string[]) => {
    const pts = keys.map((k) => byKey[k]).filter(Boolean);
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.min_angle_mean_deg).toFixed(1)},${sy(p.hausdorff_rms_units).toFixed(1)}`).join(' ');
  };

  const remeshPath = buildCurve(['helmet_original', 'helmet_remesh_dense_uvproj', 'helmet_remesh_matched_uvproj', 'helmet_remesh_coarse_uvproj']);
  const qemPath = buildCurve(['helmet_original', 'helmet_qem_matched', 'helmet_qem_low']);
  const apolloRemeshPath = buildCurve(['apollo_original', 'apollo_remesh_1.5pct']);
  const apolloQemPath = buildCurve(['apollo_original', 'apollo_qem_30k']);

  const uvRows = METRICS.filter((r) => r.uv_corrupt_pct !== null && r.uv_corrupt_pct > 0).sort(
    (a, b) => (b.uv_corrupt_pct || 0) - (a.uv_corrupt_pct || 0)
  );
  const helmetTimeRows = METRICS.filter((r) => r.model_group === 'damaged_helmet').sort(
    (a, b) => a.render_time_1024_1x_ms - b.render_time_1024_1x_ms
  );

  const labelOffsets: Record<string, { dx: number; dy: number; anchor: 'start' | 'end' | 'middle' }> = {
    helmet_original: { dx: -14, dy: -12, anchor: 'end' },
    apollo_original: { dx: 14, dy: 16, anchor: 'start' },
    helmet_remesh_dense_uvproj: { dx: -12, dy: -12, anchor: 'end' },
    helmet_remesh_matched_raw: { dx: 0, dy: -16, anchor: 'middle' },
    helmet_remesh_matched_uvproj: { dx: 12, dy: 16, anchor: 'start' },
    helmet_remesh_coarse_uvproj: { dx: 12, dy: -8, anchor: 'start' },
    helmet_qem_matched: { dx: 12, dy: -8, anchor: 'start' },
    helmet_qem_low: { dx: 12, dy: 5, anchor: 'start' },
    'apollo_remesh_1.5pct': { dx: -12, dy: -10, anchor: 'end' },
    apollo_qem_30k: { dx: -12, dy: -10, anchor: 'end' },
  };

  const cCoarse = byKey['helmet_remesh_coarse_uvproj'];
  const cQem = byKey['helmet_qem_matched'];

  return (
    <EditorialStage theme="paper" chapter={SCENE_RANGES.s10.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          top: 96,
          left: 88,
          right: 88,
          bottom: 112,
          display: 'grid',
          gridTemplateColumns: '940px 1fr',
          gap: 36,
          alignItems: 'stretch',
        }}
      >
        {/* Left Hero Card: Animated Pareto Trajectory Scatter */}
        <div
          style={{
            backgroundColor: COLORS.PAPER_ALT,
            border: `1.5px solid ${COLORS.RULE}`,
            borderRadius: 6,
            padding: '22px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: headerSpr,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h2 style={{ margin: 0, fontFamily: FONTS.SERIF, fontSize: 30, color: COLORS.INK }}>
                规则度 vs 几何误差 · 帕累托演化轨迹
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 15, color: COLORS.GRAY }}>
                实测 10 组资产对照 · 圆点半径映射三角面片数（97.6k 至 5.0k）
              </p>
            </div>
            <div style={{ display: 'flex', gap: 16, fontSize: 13.5, color: COLORS.GRAY }}>
              <span><strong style={{ color: COLORS.BLUE }}>●</strong> 重网格+重投影</span>
              <span><strong style={{ color: COLORS.CORAL }}>●</strong> 原生撕裂</span>
              <span><strong style={{ color: COLORS.TEAL }}>●</strong> 保纹理 QEM</span>
            </div>
          </div>

          <svg width={PW} height={PH} viewBox={`0 0 ${PW} ${PH}`}>
            {[20, 25, 30, 35, 40].map((v) => (
              <g key={`vx-${v}`}>
                <line x1={sx(v)} y1={pad.t} x2={sx(v)} y2={pad.t + gh} stroke={COLORS.RULE_FAINT} strokeDasharray="3,4" />
                <text x={sx(v)} y={pad.t + gh + 24} textAnchor="middle" fill={COLORS.MUTED} fontFamily={FONTS.MONO} fontSize="13">
                  {v}°
                </text>
              </g>
            ))}
            {[0, 0.0015, 0.003, 0.0045, 0.006].map((v) => (
              <g key={`vy-${v}`}>
                <line
                  x1={pad.l}
                  y1={sy(v)}
                  x2={pad.l + gw}
                  y2={sy(v)}
                  stroke={v === 0 ? COLORS.RULE : COLORS.RULE_FAINT}
                  strokeDasharray={v === 0 ? undefined : '3,4'}
                />
                <text x={pad.l - 12} y={sy(v) + 5} textAnchor="end" fill={COLORS.MUTED} fontFamily={FONTS.MONO} fontSize="13">
                  {v.toFixed(4)}
                </text>
              </g>
            ))}

            {/* Axis Labels */}
            <text x={pad.l + gw / 2} y={PH - 14} textAnchor="middle" fill={COLORS.GRAY} fontSize="14.5">
              最小内角均值（° · 越靠右三角形越规整）
            </text>
            <text
              x={22}
              y={pad.t + gh / 2}
              textAnchor="middle"
              fill={COLORS.GRAY}
              fontSize="14.5"
              transform={`rotate(-90 22 ${pad.t + gh / 2})`}
            >
              双向 Hausdorff RMS ↓
            </text>

            {/* Animated Trajectory Curves */}
            <path d={remeshPath} fill="none" stroke={COLORS.BLUE} strokeWidth="2.4" strokeDasharray="7,5" strokeDashoffset={900 * (1 - trajProg)} opacity={0.78} />
            <path d={qemPath} fill="none" stroke={COLORS.TEAL} strokeWidth="2.8" strokeDasharray="900" strokeDashoffset={900 * (1 - trajProg)} />
            <path d={apolloRemeshPath} fill="none" stroke={COLORS.BLUE} strokeWidth="1.6" strokeDasharray="4,4" opacity={0.5 * trajProg} />
            <path d={apolloQemPath} fill="none" stroke={COLORS.TEAL} strokeWidth="1.8" opacity={0.6 * trajProg} />

            {/* 4.5x Bridge Callout */}
            {trajProg > 0.7 && (
              <g opacity={interpolate(trajProg, [0.7, 1], [0, 1])}>
                <line
                  x1={sx(cCoarse.min_angle_mean_deg)}
                  y1={sy(cCoarse.hausdorff_rms_units)}
                  x2={sx(cQem.min_angle_mean_deg)}
                  y2={sy(cQem.hausdorff_rms_units)}
                  stroke={COLORS.INK}
                  strokeWidth="1.4"
                  strokeDasharray="3,3"
                />
                <rect
                  x={(sx(cCoarse.min_angle_mean_deg) + sx(cQem.min_angle_mean_deg)) / 2 - 104}
                  y={(sy(cCoarse.hausdorff_rms_units) + sy(cQem.hausdorff_rms_units)) / 2 - 15}
                  width="208"
                  height="28"
                  rx="14"
                  fill={COLORS.TEAL_TINT}
                  stroke={COLORS.TEAL}
                  strokeWidth="1.4"
                />
                <text
                  x={(sx(cCoarse.min_angle_mean_deg) + sx(cQem.min_angle_mean_deg)) / 2}
                  y={(sy(cCoarse.hausdorff_rms_units) + sy(cQem.hausdorff_rms_units)) / 2 + 4}
                  textAnchor="middle"
                  fill={COLORS.TEAL}
                  fontFamily={FONTS.MONO}
                  fontSize="13.5"
                  fontWeight="700"
                >
                  同 10.8k 面 · 误差差 4.5×
                </text>
              </g>
            )}

            {/* Scatter Points */}
            {METRICS.map((m, idx) => {
              const ptOp = interpolate(frame, [20 + idx * 8, 45 + idx * 8], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              const jx = m.model_variant === 'helmet_remesh_matched_raw' ? -5 : m.model_variant === 'helmet_remesh_matched_uvproj' ? 5 : 0;
              const cx = sx(m.min_angle_mean_deg) + jx;
              const cy = sy(m.hausdorff_rms_units);
              const r = 6 + (Math.sqrt(m.triangles_count) / Math.sqrt(97588)) * 9;
              const col = colorOf(m);
              const off = labelOffsets[m.model_variant] || { dx: 10, dy: -8, anchor: 'start' };
              return (
                <g key={m.model_variant} opacity={ptOp}>
                  <circle cx={cx} cy={cy} r={r + 4} fill={col} fillOpacity="0.16" />
                  <circle cx={cx} cy={cy} r={r} fill={col} stroke="#FFFFFF" strokeWidth="1.8" />
                  <text
                    x={cx + off.dx}
                    y={cy + off.dy}
                    textAnchor={off.anchor}
                    fill={COLORS.INK}
                    fontSize="13.5"
                    fontWeight={m.model_variant === 'helmet_qem_matched' ? '700' : '500'}
                  >
                    {m.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Stack: UV Drift Recovery + 1024px CPU Time */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, justifyContent: 'space-between' }}>
          {/* Card 1: UV Drift >10px */}
          <div
            style={{
              backgroundColor: COLORS.PAPER_ALT,
              border: `1.5px solid ${COLORS.RULE}`,
              borderRadius: 6,
              padding: '20px 24px',
              flex: 1,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
              <div style={{ fontFamily: FONTS.SERIF, fontSize: 22, fontWeight: 700, color: COLORS.INK }}>
                贴图偏移超 10 纹素占比 ↓
              </div>
              <span style={{ fontFamily: FONTS.MONO, fontSize: 13.5, fontWeight: 700, color: COLORS.TEAL }}>
                重投影修复 −79.5%
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {uvRows.map((r) => {
                const val = r.uv_corrupt_pct || 0;
                const wPct = Math.max(4, (val / 32) * 100) * uvProg;
                const col = val > 15 ? COLORS.CORAL : val <= 3 ? COLORS.TEAL : COLORS.BLUE;
                return (
                  <div key={r.model_variant}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 4 }}>
                      <span style={{ color: COLORS.INK, fontWeight: r.model_variant === 'helmet_qem_matched' ? 700 : 500 }}>
                        {r.shortLabel}
                      </span>
                      <span style={{ fontFamily: FONTS.MONO, fontWeight: 700, color: col }}>{val.toFixed(2)}%</span>
                    </div>
                    <div style={{ height: 9, backgroundColor: COLORS.RULE_FAINT, borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${wPct}%`, height: '100%', backgroundColor: col, borderRadius: 4 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 2: 1024px CPU Frame Time */}
          <div
            style={{
              backgroundColor: COLORS.PAPER_ALT,
              border: `1.5px solid ${COLORS.RULE}`,
              borderRadius: 6,
              padding: '20px 24px',
              flex: 1,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
              <div style={{ fontFamily: FONTS.SERIF, fontSize: 22, fontWeight: 700, color: COLORS.INK }}>
                1024×1024 纯 CPU 耗时 ↓
              </div>
              <span style={{ fontFamily: FONTS.MONO, fontSize: 13, color: COLORS.GRAY }}>单位 ms (越短越快)</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {helmetTimeRows.map((r) => {
                const wPct = ((r.render_time_1024_1x_ms - 65) / 42) * 100 * timeProg;
                const col = colorOf(r);
                return (
                  <div key={r.model_variant} style={{ display: 'grid', gridTemplateColumns: '165px 1fr 78px', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 13.5, color: COLORS.INK, fontWeight: r.model_variant === 'helmet_qem_matched' ? 700 : 400 }}>
                      {r.shortLabel}
                    </span>
                    <div style={{ height: 10, backgroundColor: COLORS.RULE_FAINT, borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${Math.max(8, wPct)}%`, height: '100%', backgroundColor: col, borderRadius: 4 }} />
                    </div>
                    <span style={{ fontFamily: FONTS.MONO, fontSize: 13.5, fontWeight: 700, color: col, textAlign: 'right' }}>
                      {r.render_time_1024_1x_ms.toFixed(2)} ms
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </EditorialStage>
  );
};
