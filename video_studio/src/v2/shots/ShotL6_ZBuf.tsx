import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Curtain } from '../components/Curtain';
import { Hud } from '../components/Hud';
import { LevelCard } from '../components/LevelCard';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 20, end: 232, text: '给每个像素配一张深度草稿纸：更近才覆盖。' },
];

export const ShotL6_ZBuf: React.FC = () => {
  const frame = useCurrentFrame(); // 0..240

  // Phase 1 (f60..116): wipe from L5 broken (--no-zbuffer) -> Depth buffer
  // Phase 2 (f140..200): wipe from Depth buffer -> Clean Grey shaded
  const inPhase2 = frame >= 132;
  const wipe1 = interpolate(frame, [60, 116], [1.0, 0.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const wipe2 = interpolate(frame, [140, 200], [1.0, 0.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  const codeP = crispSpring(frame, 48);
  const cpuMs = inPhase2
    ? telemetryV2.l6_grey.time_ms
    : frame >= 60
      ? telemetryV2.l6_depth.time_ms
      : telemetryV2.l5_nozbuf.time_ms;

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
        {!inPhase2 ? (
          <Curtain
            leftImg="media/v2/l5/nozbuf.png"
            rightImg="media/v2/l6/depth.png"
            progress={wipe1}
            width={940}
            height={940}
            leftLabel="关闭深度缓冲"
            rightLabel="视空间深度缓冲 [0, 1]"
            leftColor={V2_COLORS.warn}
            rightColor={V2_COLORS.teal}
          />
        ) : (
          <Curtain
            leftImg="media/v2/l6/depth.png"
            rightImg="media/v2/l6/grey.png"
            progress={wipe2}
            width={940}
            height={940}
            leftLabel="视空间深度缓冲 [0, 1]"
            rightLabel="Z-Buffer 正确遮挡"
            leftColor={V2_COLORS.muted}
            rightColor={V2_COLORS.teal}
          />
        )}
      </div>

      {/* Left Pixel Depth Rule Formula */}
      {frame >= 48 && (
        <div
          style={{
            position: 'absolute',
            left: 64,
            top: 136,
            opacity: codeP,
            transform: `translateY(${(1 - codeP) * 10}px)`,
            fontFamily: V2_FONTS.MONO,
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 700, color: V2_COLORS.ink }}>
            z &lt; depth[idx]
          </div>
          <div style={{ fontSize: 13, color: V2_COLORS.teal, marginTop: 6, letterSpacing: '0.06em' }}>
            EARLY DEPTH TEST · [0, 1]
          </div>
        </div>
      )}

      <LevelCard level={6} title="Z-buffer" />
      <Hud
        levelText="LEVEL 06 / 09 · Z-buffer"
        cpuMsText={`CPU ${cpuMs.toFixed(2)} ms`}
        delay={38}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
