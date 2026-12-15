import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Hud } from '../components/Hud';
import { LevelCard } from '../components/LevelCard';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

const FRAMES = telemetryV2.l7; // 48 frames orbiting light

const SUBS: SubtitleCue[] = [
  { start: 20, end: 232, text: '计算法线与半程向量，灰模瞬间有了受光体积。' },
];

export const ShotL7_Light: React.FC = () => {
  const frame = useCurrentFrame(); // 0..240
  const lightIdx = Math.min(FRAMES.length - 1, Math.floor(frame / 5));
  const cur = FRAMES[lightIdx];
  const file = `media/v2/l7/light_${String(cur.index).padStart(2, '0')}.png`;

  const rad = (cur.theta_deg * Math.PI) / 180;
  const cx = 54;
  const cy = 54;
  const radius = 36;
  const ax = cx + Math.cos(rad) * radius;
  const ay = cy - Math.sin(rad) * radius;
  const dialEnter = crispSpring(frame, 20);

  return (
    <ShotShell dur={240} theme="dark">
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
          src={staticFile(file)}
          style={{ width: 940, height: 940, objectFit: 'contain', display: 'block' }}
        />
      </div>

      {/* Minimal SVG Orbiting Light Vector Ring (Top-Right under HUD) */}
      <div
        style={{
          position: 'absolute',
          right: 72,
          top: 96,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity: dialEnter,
          pointerEvents: 'none',
        }}
      >
        <svg width={108} height={108} viewBox="0 0 108 108">
          <defs>
            <marker id="light-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L0,6 L6,3 z" fill={V2_COLORS.teal} />
            </marker>
          </defs>
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="rgba(236, 232, 223, 0.2)"
            strokeWidth={1.5}
          />
          <line
            x1={cx}
            y1={cy}
            x2={ax}
            y2={ay}
            stroke={V2_COLORS.teal}
            strokeWidth={2}
            markerEnd="url(#light-arrow)"
          />
          <circle cx={ax} cy={ay} r={4.5} fill={V2_COLORS.ink} />
        </svg>
        <div
          style={{
            marginTop: 6,
            fontFamily: V2_FONTS.MONO,
            fontSize: 13,
            letterSpacing: '0.06em',
            color: V2_COLORS.muted,
          }}
        >
          LIGHT θ = {Math.round(cur.theta_deg)}°
        </div>
      </div>

      <LevelCard level={7} title="光照" />
      <Hud
        levelText="LEVEL 07 / 09 · 光照"
        cpuMsText={`CPU ${cur.time_ms.toFixed(2)} ms`}
        delay={38}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
