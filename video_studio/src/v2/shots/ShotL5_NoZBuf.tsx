import React from 'react';
import { noise2D } from '@remotion/noise';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Hud } from '../components/Hud';
import { LevelCard } from '../components/LevelCard';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 20, end: 152, text: '不测深度，后画的三角形就会粗暴盖住先画的。' },
];

export const ShotL5_NoZBuf: React.FC = () => {
  const frame = useCurrentFrame(); // 0..160

  // 3px glitch shake during first 12 frames using @remotion/noise
  const shakeDecay = frame < 12 ? 1 - frame / 12 : 0;
  const dx = shakeDecay * 3 * noise2D('l5x', frame * 0.85, 0.1);
  const dy = shakeDecay * 3 * noise2D('l5y', 0.3, frame * 0.85);

  const ringP = crispSpring(frame, 55);
  const flagP = crispSpring(frame, 44);

  return (
    <ShotShell dur={160} theme="dark">
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `translate(${dx}px, ${dy}px)`,
        }}
      >
        <div style={{ position: 'relative', width: 940, height: 940 }}>
          <Img
            src={staticFile('media/v2/l5/nozbuf.png')}
            style={{ width: 940, height: 940, objectFit: 'contain', display: 'block' }}
          />
          {/* Dashed warn-colored circles highlighting painter's overlap artifacts */}
          {frame >= 55 && (
            <svg width={940} height={940} viewBox="0 0 940 940" style={{ position: 'absolute', inset: 0 }}>
              <circle
                cx={416}
                cy={580}
                r={145 * ringP}
                fill="none"
                stroke={V2_COLORS.warn}
                strokeWidth={2.5}
                strokeDasharray="10 7"
                opacity={ringP}
              />
              <circle
                cx={286}
                cy={420}
                r={90 * ringP}
                fill="none"
                stroke={V2_COLORS.warn}
                strokeWidth={2.2}
                strokeDasharray="8 6"
                opacity={ringP}
              />
            </svg>
          )}
        </div>
      </div>

      {/* CLI Flag Annotation */}
      <div
        style={{
          position: 'absolute',
          right: 72,
          top: 98,
          opacity: flagP,
          textAlign: 'right',
          fontFamily: V2_FONTS.MONO,
        }}
      >
        <div style={{ fontSize: 15, color: V2_COLORS.warn, letterSpacing: '0.08em' }}>
          --no-zbuffer
        </div>
        <div style={{ fontSize: 13, color: V2_COLORS.muted, marginTop: 4 }}>
          背面管线穿出面罩前方
        </div>
      </div>

      <LevelCard level={5} title="深度乱了" />
      <Hud
        levelText="LEVEL 05 / 09 · 深度乱了"
        cpuMsText={`CPU ${telemetryV2.l5_nozbuf.time_ms.toFixed(2)} ms`}
        delay={38}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
