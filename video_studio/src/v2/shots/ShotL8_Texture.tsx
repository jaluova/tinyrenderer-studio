import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Hud } from '../components/Hud';
import { LevelCard } from '../components/LevelCard';
import { ShotShell } from '../components/ShotShell';
import { Stamp } from '../components/Stamp';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 20, end: 232, text: 'OBJ 原点在左下，图像在左上——差个 1 − v 全倒了。' },
];

export const ShotL8_Texture: React.FC = () => {
  const frame = useCurrentFrame(); // 0..240
  const flipBack = crispSpring(frame, 120);
  const showFixed = flipBack > 0.5;
  const quipP = crispSpring(frame, 60);
  const quipFade = frame >= 120 ? Math.max(0, 1 - flipBack * 2) : quipP;

  // Elastic vertical snap flip around mid-transition f120
  const flipScaleY =
    frame < 120
      ? 1
      : 0.92 + 0.08 * Math.abs(Math.cos((1 - flipBack) * Math.PI));

  const cpuMs = showFixed ? telemetryV2.l8_flip_on.time_ms : telemetryV2.l8_flip_off.time_ms;

  return (
    <ShotShell dur={240} theme="dark">
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scaleY(${flipScaleY})`,
        }}
      >
        <Img
          src={staticFile(showFixed ? 'media/v2/l8/flip_on.png' : 'media/v2/l8/flip_off.png')}
          style={{ width: 940, height: 940, objectFit: 'contain', display: 'block' }}
        />
      </div>

      {/* Playful Quip at f60 before flip correction (well below flag tag) */}
      {frame >= 60 && quipFade > 0.01 && (
        <div
          style={{
            position: 'absolute',
            right: 88,
            top: 146,
            opacity: quipFade,
            transform: `translateY(${(1 - quipP) * 10}px)`,
            fontFamily: V2_FONTS.SANS,
            fontSize: 24,
            color: V2_COLORS.warn,
            letterSpacing: '0.02em',
          }}
        >
          ……好像哪里不对
        </div>
      )}

      {/* Flag indicator + 1 - v Stamp */}
      <div
        style={{
          position: 'absolute',
          right: 88,
          top: 98,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 14,
        }}
      >
        <div
          style={{
            fontFamily: V2_FONTS.MONO,
            fontSize: 14,
            letterSpacing: '0.08em',
            color: showFixed ? V2_COLORS.teal : V2_COLORS.warn,
            opacity: interpolate(frame, [40, 52], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
          }}
        >
          {showFixed ? '--flip-v (默认校正)' : '--no-flip-v (V 轴未翻转)'}
        </div>
        <Stamp text="1 − v" startFrame={140} color={V2_COLORS.warn} rotateDeg={-3} />
      </div>

      <LevelCard level={8} title="贴图" />
      <Hud
        levelText="LEVEL 08 / 09 · 贴图"
        cpuMsText={`CPU ${cpuMs.toFixed(2)} ms`}
        delay={38}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
