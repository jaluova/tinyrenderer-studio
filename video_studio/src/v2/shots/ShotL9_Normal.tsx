import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Curtain } from '../components/Curtain';
import { Hud } from '../components/Hud';
import { LevelCard } from '../components/LevelCard';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { EASE_OUT_EXPO } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 18, end: 152, text: '不加一个顶点，切线法线让划痕和螺丝立了起来。' },
];

export const ShotL9_Normal: React.FC = () => {
  const frame = useCurrentFrame(); // 0..160

  // Smoothly sweep 0.85 -> 0.20 (f20..90), then settle to 0.55 (f90..145)
  const p1 = interpolate(frame, [20, 90], [0.85, 0.2], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const p2 = interpolate(frame, [90, 145], [0.2, 0.55], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const curtainPos = frame < 90 ? p1 : p2;

  return (
    <ShotShell dur={160} theme="dark">
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Curtain
          leftImg="media/v2/l9/nonormal.png"
          rightImg="media/v2/l9/full.png"
          progress={curtainPos}
          width={940}
          height={940}
          leftLabel="无法线贴图 (--no-normal-map)"
          rightLabel="切线空间法线 (2×SSAA)"
        />
      </div>

      <LevelCard level={9} title="法线贴图" />
      <Hud
        levelText="LEVEL 09 / 09 · 法线贴图"
        cpuMsText={`CPU ${telemetryV2.l9_full.time_ms.toFixed(1)} ms`}
        delay={38}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
