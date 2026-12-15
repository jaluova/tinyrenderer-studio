import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Hud } from '../components/Hud';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';

const FRAMES = telemetryV2.finale; // 160 turntable frames (1080x1080)

const SUBS: SubtitleCue[] = [
  { start: 12, end: 152, text: '九步通关：五通道 PBR，单帧纯 CPU 仅需几十毫秒。' },
];

export const ShotFinale: React.FC = () => {
  const frame = useCurrentFrame(); // 0..160
  const idx = Math.min(FRAMES.length - 1, frame);
  const cur = FRAMES[idx];
  const imgFile = `media/v2/finale/f_${String(cur.index).padStart(3, '0')}.png`;

  // Live sparkline across recent frames
  const sparkW = 540;
  const sparkH = 34;
  const windowPts = FRAMES.slice(0, idx + 1);
  const minMs = Math.min(...FRAMES.map((r) => r.time_ms)) * 0.92;
  const maxMs = Math.max(...FRAMES.map((r) => r.time_ms)) * 1.05;
  const span = Math.max(1, maxMs - minMs);

  const pts = windowPts
    .map((r, i) => {
      const x = (i / Math.max(1, FRAMES.length - 1)) * sparkW;
      const y = sparkH - ((r.time_ms - minMs) / span) * (sparkH - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <ShotShell dur={160} theme="dark" pushEnd={1.03}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Img
          src={staticFile(imgFile)}
          style={{ width: 920, height: 920, objectFit: 'contain', display: 'block' }}
        />
      </div>

      {/* Minimal Bottom-Right CPU Latency Sparkline */}
      <div
        style={{
          position: 'absolute',
          right: 64,
          bottom: 108,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          pointerEvents: 'none',
        }}
      >
        <svg width={sparkW} height={sparkH}>
          <line x1={0} y1={sparkH - 1} x2={sparkW} y2={sparkH - 1} stroke="rgba(236,232,223,0.14)" strokeWidth={1} />
          {windowPts.length >= 2 && (
            <polyline fill="none" stroke={V2_COLORS.teal} strokeWidth={2} points={pts} />
          )}
        </svg>
        <div
          style={{
            marginTop: 5,
            fontFamily: V2_FONTS.MONO,
            fontSize: 12.5,
            color: V2_COLORS.muted,
            letterSpacing: '0.06em',
          }}
        >
          1080×1080 PBR TURNTABLE · YAW {Math.round(cur.yaw)}°
        </div>
      </div>

      <Hud
        levelText="CLEAR · 09 / 09 · 全管线打通"
        cpuMsText={`CPU ${cur.time_ms.toFixed(2)} ms`}
        delay={0}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
