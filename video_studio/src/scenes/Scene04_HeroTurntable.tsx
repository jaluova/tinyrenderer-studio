import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import telemetry from '../data/telemetry.json';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 8, end: 215, text: '以下每一帧均由 C++17 核心在 CPU 现场逐像素光栅化输出，无任何硬件 GPU 三角形绘制。' },
  { start: 215, end: 432, text: '在 720×720 分辨率下，Damaged Helmet 全套 5 通道 PBR 与 TBN 法线着色单帧实测约 49–63 ms。' },
];

export const Scene04_HeroTurntable: React.FC = () => {
  const frame = useCurrentFrame(); // 0..440
  const turnLen = telemetry.hero_turntable.length; // 90
  // Complete ~2 full revolutions across 440 frames
  const idx = Math.floor((frame / 440) * turnLen * 2) % turnLen;
  const padded = String(idx).padStart(3, '0');
  const sample = telemetry.hero_turntable[idx];

  // Build real CLI frame-time sparkline over sliding 36-step window
  const windowPoints = Array.from({ length: 36 }, (_, k) => {
    const tIdx = (idx - 35 + k + turnLen) % turnLen;
    return telemetry.hero_turntable[tIdx].time_ms;
  });
  const minMs = Math.min(...windowPoints, 46);
  const maxMs = Math.max(...windowPoints, 64);
  const sparkPath = windowPoints
    .map((ms, k) => {
      const x = (k / 35) * 440;
      const y = 76 - ((ms - minMs) / Math.max(1, maxMs - minMs)) * 60;
      return `${k === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const compassAngleRad = ((sample.yaw - 90) * Math.PI) / 180;
  const dotX = 64 + Math.cos(compassAngleRad) * 44;
  const dotY = 64 + Math.sin(compassAngleRad) * 44;

  const badgeIn = interpolate(frame, [0, 24], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <EditorialStage theme="dark" chapter={SCENE_RANGES.s04.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          top: 96,
          left: 88,
          right: 88,
          bottom: 112,
          display: 'grid',
          gridTemplateColumns: '700px 1fr',
          gap: 64,
          alignItems: 'center',
          opacity: badgeIn,
        }}
      >
        {/* Left: Pure CPU Rendered Frame */}
        <div
          style={{
            backgroundColor: '#0E1117',
            border: `1.5px solid ${COLORS.DARK_RULE}`,
            borderRadius: 6,
            padding: 16,
            boxShadow: '0 24px 64px rgba(0, 0, 0, 0.55)',
          }}
        >
          <Img
            src={staticFile(`media/turntable/frame_${padded}.png`)}
            style={{ width: 668, height: 668, display: 'block', borderRadius: 4 }}
          />
        </div>

        {/* Right: Live CPU Telemetry Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontFamily: FONTS.MONO, fontSize: 14, color: COLORS.DARK_BLUE, fontWeight: 700 }}>
                LIVE CPU CLI TELEMETRY · build/tinyrenderer_cli
              </div>
              <h2 style={{ margin: '6px 0 0', fontFamily: FONTS.SERIF, fontSize: 40, color: COLORS.DARK_INK }}>
                Damaged Helmet 全视角光栅
              </h2>
            </div>

            {/* Yaw Compass Dial */}
            <svg width="128" height="128" viewBox="0 0 128 128">
              <circle cx="64" cy="64" r="44" fill="none" stroke={COLORS.DARK_RULE} strokeWidth="1.5" />
              <circle cx="64" cy="64" r="2.5" fill={COLORS.DARK_GRAY} />
              <line x1="64" y1="64" x2={dotX} y2={dotY} stroke={COLORS.DARK_BLUE} strokeWidth="1.8" />
              <circle cx={dotX} cy={dotY} r="5.5" fill={COLORS.DARK_TEAL} />
              <text x="64" y="14" textAnchor="middle" fill={COLORS.DARK_GRAY} fontFamily={FONTS.MONO} fontSize="11">
                0°
              </text>
              <text x="64" y="122" textAnchor="middle" fill={COLORS.DARK_INK} fontFamily={FONTS.MONO} fontSize="13" fontWeight="700">
                YAW {sample.yaw.toFixed(0)}°
              </text>
            </svg>
          </div>

          {/* 4-cell Architectural Metric Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 16,
            }}
          >
            {[
              { label: '单帧纯 CPU 耗时', val: `${sample.time_ms.toFixed(2)} ms`, color: COLORS.DARK_TEAL },
              { label: '裁剪剔除后绘制面数', val: `${sample.tris_drawn.toLocaleString()} / 15,452`, color: COLORS.DARK_INK },
              { label: '帧缓冲分辨率', val: '720 × 720 (1× SSAA)', color: COLORS.DARK_INK },
              { label: '有效着色通道', val: 'Albedo + TBN + MR + AO + Emissive', color: COLORS.DARK_BLUE },
            ].map((m) => (
              <div
                key={m.label}
                style={{
                  backgroundColor: COLORS.DARK_SURFACE,
                  border: `1px solid ${COLORS.DARK_RULE}`,
                  borderRadius: 6,
                  padding: '18px 20px',
                }}
              >
                <div style={{ fontSize: 14, color: COLORS.DARK_GRAY }}>{m.label}</div>
                <div
                  style={{
                    fontFamily: FONTS.MONO,
                    fontSize: 23,
                    fontWeight: 700,
                    color: m.color,
                    marginTop: 8,
                  }}
                >
                  {m.val}
                </div>
              </div>
            ))}
          </div>

          {/* Real CPU Sparkline */}
          <div
            style={{
              backgroundColor: COLORS.DARK_SURFACE,
              border: `1px solid ${COLORS.DARK_RULE}`,
              borderRadius: 6,
              padding: '18px 22px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 15, color: COLORS.DARK_GRAY }}>最近 36 帧 CPU 光栅耗时轨迹</span>
              <span style={{ fontFamily: FONTS.MONO, fontSize: 14, color: COLORS.DARK_TEAL }}>
                范围 {minMs.toFixed(1)} – {maxMs.toFixed(1)} ms
              </span>
            </div>
            <svg width="100%" height="84" viewBox="0 0 440 84" preserveAspectRatio="none">
              <path d={sparkPath} fill="none" stroke={COLORS.DARK_TEAL} strokeWidth="2.4" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </div>
    </EditorialStage>
  );
};
