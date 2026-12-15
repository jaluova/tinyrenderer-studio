import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Hud } from '../components/Hud';
import { LevelCard } from '../components/LevelCard';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';

const STAGES = telemetryV2.l4; // 24 stages: index 0..23

const SUBS: SubtitleCue[] = [
  { start: 20, end: 232, text: '一万五千个三角形依次进场，轮廓就站起来了。' },
];

export const ShotL4_Mesh: React.FC = () => {
  const frame = useCurrentFrame(); // 0..240

  // Map f20..212 to stage 0..23 with slight deceleration curve (faster early, slower dense detail)
  const prog = interpolate(frame, [20, 212], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const stageIdx = Math.min(STAGES.length - 1, Math.floor(prog * STAGES.length));
  const cur = STAGES[stageIdx];
  const stageFile = `media/v2/l4/stage_${String(cur.index).padStart(2, '0')}.png`;

  const imgEnter = crispSpring(frame, 18);

  return (
    <ShotShell dur={240} theme="dark">
      {/* Large Centered 940px 3D Subject (>=87% height) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: imgEnter,
        }}
      >
        <Img
          src={staticFile(stageFile)}
          style={{
            height: 940,
            width: 940,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      </div>

      {/* Minimal Face Counter Overlay in Left Margin */}
      <div
        style={{
          position: 'absolute',
          left: 64,
          bottom: 138,
          opacity: imgEnter,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            fontFamily: V2_FONTS.MONO,
            fontSize: 44,
            fontWeight: 700,
            fontVariantNumeric: 'tabular-nums',
            color: V2_COLORS.ink,
          }}
        >
          {cur.faces.toLocaleString('en-US')}
        </div>
        <div
          style={{
            fontFamily: V2_FONTS.MONO,
            fontSize: 13.5,
            letterSpacing: '0.1em',
            color: V2_COLORS.muted,
            marginTop: 4,
          }}
        >
          TRIANGLES · WIREFRAME
        </div>
      </div>

      <LevelCard level={4} title="15,452 个三角形" />
      <Hud
        levelText="LEVEL 04 / 09 · 15,452 个三角形"
        cpuMsText={`CPU ${cur.time_ms.toFixed(2)} ms`}
        delay={38}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
