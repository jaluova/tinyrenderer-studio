import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Countdown } from '../components/Countdown';
import { Curtain } from '../components/Curtain';
import { Hud } from '../components/Hud';
import { KineticTitle } from '../components/KineticTitle';
import { Loupe } from '../components/Loupe';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';

// Visor cyan ring UV tearing center verified in stills/helmet_remesh_matched_raw/shaded.png
const R3_LOUPE_UV = { x: 0.305, y: 0.615 };

const SUBS: SubtitleCue[] = [
  { start: 10, end: 136, text: '重网格后的头盔，发光环怎么糊成了一片？' },
  { start: 142, end: 282, text: '岛约束重投影把 UV 错位从 30.12% 降到 6.18%。' },
  { start: 288, end: 392, text: '贴图修好了——那重网格和 QEM，谁更像原版？' },
];

export const ShotR3_UV: React.FC = () => {
  const frame = useCurrentFrame(); // 0..400
  const stageSize = 880;

  const revealT = interpolate(frame, [140, 250], [0.06, 0.88], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const inCurtain = frame >= 136;
  const promptFade = 1 - interpolate(frame, [126, 140], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  // UV corruption percentage counter rolling 30.12% -> 6.18% with curtain progress
  const pctVal = interpolate(frame, [146, 255], [30.12, 6.18], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const counterP = crispSpring(frame, 145);
  const thesisP = crispSpring(frame, 292);

  return (
    <ShotShell dur={400} theme="dark" pushEnd={1.03}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingBottom: 16,
        }}
      >
        <div style={{ position: 'relative', width: stageSize, height: stageSize }}>
          {!inCurtain ? (
            <Img
              src={staticFile('media/stills/helmet_remesh_matched_raw/shaded.png')}
              style={{ width: stageSize, height: stageSize, display: 'block', objectFit: 'contain' }}
            />
          ) : (
            <Curtain
              leftImg="media/stills/helmet_remesh_matched_uvproj/shaded.png"
              rightImg="media/stills/helmet_remesh_matched_raw/shaded.png"
              progress={revealT}
              width={stageSize}
              height={stageSize}
              leftLabel="岛约束 UV 重投影 (6.18%)"
              rightLabel="直接重网格采样 (30.12%)"
              leftColor={V2_COLORS.teal}
              rightColor={V2_COLORS.warn}
            />
          )}

          {frame >= 90 && frame < 240 && (
            <Loupe
              src={
                frame < 185
                  ? 'media/stills/helmet_remesh_matched_raw/shaded.png'
                  : 'media/stills/helmet_remesh_matched_uvproj/shaded.png'
              }
              stageW={stageSize}
              stageH={stageSize}
              focusNormX={R3_LOUPE_UV.x}
              focusNormY={R3_LOUPE_UV.y}
              centerX={R3_LOUPE_UV.x * stageSize - 32}
              centerY={R3_LOUPE_UV.y * stageSize}
              diameter={236}
              zoom={3}
              startFrame={90}
              label={frame < 185 ? '发光环接缝撕裂 · 3×' : '重投影复位 · 3×'}
            />
          )}
        </div>
      </div>

      {/* Left Prompt + Countdown (f0..140) */}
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
          <KineticTitle text="发光环怎么糊了？" startFrame={12} fontSize={40} color={V2_COLORS.warn} />
          <Countdown startFrame={60} size={92} />
        </div>
      )}

      {/* Right Counter Rolling 30.12% -> 6.18% (f145+) */}
      {frame >= 145 && (
        <div
          style={{
            position: 'absolute',
            right: 72,
            top: 102,
            opacity: counterP,
            textAlign: 'right',
            fontFamily: V2_FONTS.MONO,
          }}
        >
          <div style={{ fontSize: 13.5, color: V2_COLORS.muted, letterSpacing: '0.08em' }}>
            UV 错位面片 (&gt;10px)
          </div>
          <div
            style={{
              fontSize: 48,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              color: pctVal < 12 ? V2_COLORS.teal : V2_COLORS.warn,
              marginTop: 4,
            }}
          >
            {pctVal.toFixed(2)}%
          </div>
          {frame >= 225 && (
            <div style={{ fontSize: 14, color: V2_COLORS.teal, marginTop: 4 }}>
              相对降幅 −79.5% · 15,331 面
            </div>
          )}
        </div>
      )}

      {/* Phase 2 Hook Prompt (f292+) */}
      {frame >= 292 && (
        <div
          style={{
            position: 'absolute',
            left: 72,
            top: 108,
            opacity: thesisP,
            transform: `translateY(${(1 - thesisP) * 12}px)`,
            fontFamily: V2_FONTS.SERIF,
            fontSize: 30,
            color: V2_COLORS.ink,
          }}
        >
          贴图修好了——<br />
          <span style={{ color: V2_COLORS.teal }}>接下来比几何保真度。</span>
        </div>
      )}

      <Hud
        levelText="SPOT THE BUG · ROUND 03 · UV 重投影"
        cpuMsText={frame < 140 ? 'CPU 93.20 ms' : 'CPU 95.13 ms'}
        delay={0}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
