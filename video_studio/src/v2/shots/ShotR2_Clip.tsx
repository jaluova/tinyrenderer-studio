import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Countdown } from '../components/Countdown';
import { Curtain } from '../components/Curtain';
import { Hud } from '../components/Hud';
import { KineticTitle } from '../components/KineticTitle';
import { Loupe } from '../components/Loupe';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 8, end: 112, text: '哪片跨过了近平面？' },
  { start: 116, end: 232, text: '穿过近平面的三角形要在齐次空间齐整切一刀再重组。' },
];

export const ShotR2_Clip: React.FC = () => {
  const frame = useCurrentFrame(); // 0..240
  const stageW = 1040;
  const stageH = 874;

  const revealT = interpolate(frame, [118, 192], [0.06, 0.88], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const inCurtain = frame >= 114;
  const promptFade = 1 - interpolate(frame, [104, 120], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const flagEnter = crispSpring(frame, 132);

  return (
    <ShotShell dur={240} theme="dark" pushEnd={1.03}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingBottom: 24,
        }}
      >
        <div style={{ position: 'relative', width: stageW, height: stageH }}>
          {!inCurtain ? (
            <Img
              src={staticFile('media/v2/r2/clip_checker.png')}
              style={{ width: stageW, height: stageH, display: 'block', objectFit: 'contain' }}
            />
          ) : (
            <Curtain
              leftImg="media/v2/r2/clip_wire.png"
              rightImg="media/v2/r2/clip_checker.png"
              progress={revealT}
              width={stageW}
              height={stageH}
              leftLabel="齐次裁剪重组线框 (Fan Triangulation)"
              rightLabel="近平面裁剪棋盘格 (z + w ≥ 0)"
              leftColor={V2_COLORS.teal}
              rightColor={V2_COLORS.ink}
            />
          )}

          {frame >= 72 && frame < 185 && (
            <Loupe
              src="media/v2/r2/clip_wire.png"
              stageW={stageW}
              stageH={stageH}
              focusNormX={0.25}
              focusNormY={0.71}
              centerX={260}
              centerY={618}
              diameter={230}
              zoom={3}
              startFrame={72}
              label="裁剪切角重组 · 3×"
            />
          )}
        </div>
      </div>

      {promptFade > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: 72,
            top: 98,
            opacity: promptFade,
            display: 'flex',
            alignItems: 'center',
            gap: 24,
          }}
        >
          <KineticTitle text="哪里穿过近平面？" startFrame={12} fontSize={40} color={V2_COLORS.warn} />
          <Countdown startFrame={40} size={90} />
        </div>
      )}

      {frame >= 132 && (
        <div
          style={{
            position: 'absolute',
            right: 72,
            top: 102,
            opacity: flagEnter,
            textAlign: 'right',
            fontFamily: V2_FONTS.MONO,
          }}
        >
          <div style={{ fontSize: 15, color: V2_COLORS.teal, letterSpacing: '0.06em' }}>
            --scene clip --near 0.35
          </div>
          <div style={{ fontSize: 13, color: V2_COLORS.muted, marginTop: 4 }}>
            Sutherland–Hodgman 齐次裁剪
          </div>
        </div>
      )}

      <Hud
        levelText="SPOT THE BUG · ROUND 02 · 近平面裁剪"
        cpuMsText={`CPU ${telemetryV2.r2_clip_wire.time_ms.toFixed(2)} ms`}
        delay={0}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
