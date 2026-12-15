import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Countdown } from '../components/Countdown';
import { Curtain } from '../components/Curtain';
import { Hud } from '../components/Hud';
import { KineticTitle } from '../components/KineticTitle';
import { Loupe } from '../components/Loupe';
import { ShotShell } from '../components/ShotShell';
import { Stamp } from '../components/Stamp';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 10, end: 155, text: '哪里不对？棋盘格为什么在中间折弯了？' },
  { start: 162, end: 312, text: '忽略透视深度，屏幕插值必然扭曲——必须先乘 1/w。' },
];

export const ShotR1_Persp: React.FC = () => {
  const frame = useCurrentFrame(); // 0..320
  const stageW = 1040;
  const stageH = 874; // preserves 1200:1008 ratio

  const revealT = interpolate(frame, [160, 240], [0.05, 0.92], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const inCurtain = frame >= 156;
  const titleFade = 1 - interpolate(frame, [136, 150], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const flagEnter = crispSpring(frame, 180);

  return (
    <ShotShell dur={320} theme="dark" pushEnd={1.03}>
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
              src={staticFile('media/v2/r1/persp_off.png')}
              style={{ width: stageW, height: stageH, display: 'block', objectFit: 'contain' }}
            />
          ) : (
            <Curtain
              leftImg="media/v2/r1/persp_on.png"
              rightImg="media/v2/r1/persp_off.png"
              progress={revealT}
              width={stageW}
              height={stageH}
              leftLabel="1/w 透视校正 ON"
              rightLabel="屏幕仿射插值 OFF"
              leftColor={V2_COLORS.teal}
              rightColor={V2_COLORS.warn}
            />
          )}

          {/* Loupe locks onto diagonal fold distortion (0.36, 0.44) at f100..220 */}
          {frame >= 100 && frame < 235 && (
            <Loupe
              src="media/v2/r1/persp_off.png"
              stageW={stageW}
              stageH={stageH}
              focusNormX={0.36}
              focusNormY={0.44}
              centerX={374}
              centerY={384}
              diameter={236}
              zoom={3}
              startFrame={100}
              label="对角线折弯畸变 · 3×"
            />
          )}
        </div>
      </div>

      {/* Top-Left Prompt & 3-beat Countdown */}
      {titleFade > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: 72,
            top: 98,
            opacity: titleFade,
            display: 'flex',
            alignItems: 'center',
            gap: 24,
          }}
        >
          <KineticTitle text="哪里不对？" startFrame={16} fontSize={44} color={V2_COLORS.warn} />
          <Countdown startFrame={80} size={94} />
        </div>
      )}

      {/* Parameter Callout + Report Stamp */}
      {frame >= 180 && (
        <div
          style={{
            position: 'absolute',
            left: 72,
            top: 102,
            opacity: flagEnter,
            fontFamily: V2_FONTS.MONO,
          }}
        >
          <div style={{ fontSize: 15, color: V2_COLORS.warn, letterSpacing: '0.06em' }}>
            --no-perspective-correct
          </div>
          <div style={{ fontSize: 13, color: V2_COLORS.muted, marginTop: 4 }}>
            双曲深度插值：u/w , v/w , 1/w
          </div>
        </div>
      )}

      <div style={{ position: 'absolute', right: 72, top: 100 }}>
        <Stamp text="报告 图 2" startFrame={260} color={V2_COLORS.teal} rotateDeg={-3} />
      </div>

      <Hud
        levelText="SPOT THE BUG · ROUND 01 · 透视插值"
        cpuMsText={`CPU ${telemetryV2.r1_persp_on.time_ms.toFixed(2)} ms`}
        delay={0}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
