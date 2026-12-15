import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { Curtain } from '../components/Curtain';
import { Hud } from '../components/Hud';
import { ShotShell } from '../components/ShotShell';
import { Stamp } from '../components/Stamp';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 12, end: 152, text: '阿波罗登月舱：QEM 少用一万六千面，天线梯架毫发无伤。' },
];

export const ShotApollo: React.FC = () => {
  const frame = useCurrentFrame(); // 0..160
  const curtainPos = interpolate(frame, [18, 118], [0.84, 0.24], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const statEnter = crispSpring(frame, 12);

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
        <Curtain
          leftImg="media/stills/apollo_remesh_1.5pct/shaded.png"
          rightImg="media/stills/apollo_qem_30k/shaded.png"
          progress={curtainPos}
          width={880}
          height={880}
          leftLabel="重网格 1.5% · 46,467 面"
          rightLabel="QEM 30k · 29,999 面 (-35%)"
          leftColor={V2_COLORS.warn}
          rightColor={V2_COLORS.teal}
        />
      </div>

      {/* Left H_rms Callout */}
      <div
        style={{
          position: 'absolute',
          left: 72,
          bottom: 132,
          opacity: statEnter,
          fontFamily: V2_FONTS.MONO,
        }}
      >
        <div style={{ fontSize: 13, color: V2_COLORS.warn, letterSpacing: '0.08em' }}>REMESH 1.5%</div>
        <div style={{ fontSize: 28, fontWeight: 700, color: V2_COLORS.ink, marginTop: 4 }}>46,467 面</div>
        <div style={{ fontSize: 15, color: V2_COLORS.muted, marginTop: 2 }}>H_rms = 0.005211</div>
      </div>

      {/* Right H_rms Callout + Stamp */}
      <div
        style={{
          position: 'absolute',
          right: 72,
          bottom: 132,
          opacity: statEnter,
          textAlign: 'right',
          fontFamily: V2_FONTS.MONO,
        }}
      >
        <div style={{ fontSize: 13, color: V2_COLORS.teal, letterSpacing: '0.08em' }}>QEM CAD · WINNER</div>
        <div style={{ fontSize: 28, fontWeight: 700, color: V2_COLORS.teal, marginTop: 4 }}>29,999 面</div>
        <div style={{ fontSize: 15, color: V2_COLORS.ink, marginTop: 2 }}>H_rms = 0.003395</div>
      </div>

      <div style={{ position: 'absolute', right: 72, top: 100 }}>
        <Stamp text="报告 图 3–4" startFrame={42} color={V2_COLORS.teal} rotateDeg={-3} />
      </div>

      <Hud levelText="CROSS-ASSET · APOLLO LUNAR MODULE CAD" cpuMsText="ORIG 97,588 TRIS" delay={0} />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
