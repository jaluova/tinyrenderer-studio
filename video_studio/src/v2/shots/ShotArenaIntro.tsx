import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import telemetryV2 from '../../../public/media/v2/telemetry_v2.json';
import { Hud } from '../components/Hud';
import { KineticTitle } from '../components/KineticTitle';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, easeProgress } from '../lib/beat';

const ARENA_FRAMES = telemetryV2.arena; // 240 synchronized turntable angles (720x720)

const SUBS: SubtitleCue[] = [
  { start: 82, end: 232, text: '同样 10,796 个面，上同一套渲染器同台旋转。' },
];

export const ShotArenaIntro: React.FC = () => {
  const frame = useCurrentFrame(); // 0..240
  const idx = Math.min(ARENA_FRAMES.length - 1, frame);
  const cur = ARENA_FRAMES[idx];
  const pad3 = String(cur.index).padStart(3, '0');

  // Bar 1 (f0..80): Big centered thesis title; f72..240: dual synchronized turntables
  const titleExit = 1 - easeProgress(frame, 68, 88);
  const dualEnter = crispSpring(frame, 76);

  return (
    <ShotShell dur={240} theme="dark" pushEnd={1.03}>
      {/* Bar 1 Arena Thesis Prompt */}
      {titleExit > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: titleExit,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              fontFamily: V2_FONTS.MONO,
              fontSize: 15,
              letterSpacing: '0.16em',
              color: V2_COLORS.teal,
              marginBottom: 18,
            }}
          >
            PHASE 02 · MATCHED FACE-COUNT ARENA
          </div>
          <KineticTitle
            text="同样 10,796 个面，谁更像原版？"
            startFrame={10}
            staggerFrames={2}
            fontSize={62}
            color={V2_COLORS.ink}
          />
        </div>
      )}

      {/* Dual Synchronized 720x720 Turntables (f76..240) */}
      {frame >= 72 && (
        <div
          style={{
            position: 'absolute',
            top: 96,
            left: 80,
            right: 80,
            bottom: 112,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 48,
            alignItems: 'center',
            opacity: dualEnter,
            transform: `scale(${interpolate(dualEnter, [0, 1], [0.94, 1.0])})`,
          }}
        >
          {/* Left: Isotropic Remesh 2.6% */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Img
              src={staticFile(`media/v2/arena/remesh_${pad3}.png`)}
              style={{ width: 680, height: 680, objectFit: 'contain', display: 'block' }}
            />
            <div style={{ marginTop: 10, display: 'flex', gap: 16, alignItems: 'baseline' }}>
              <span style={{ fontFamily: V2_FONTS.SERIF, fontSize: 28, fontWeight: 700, color: V2_COLORS.warn }}>
                各向同性重网格 2.6%
              </span>
              <span style={{ fontFamily: V2_FONTS.MONO, fontSize: 14, color: V2_COLORS.muted }}>
                minAng 31.63° · {cur.remesh_ms.toFixed(1)} ms
              </span>
            </div>
          </div>

          {/* Right: Texture-Aware QEM */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Img
              src={staticFile(`media/v2/arena/qem_${pad3}.png`)}
              style={{ width: 680, height: 680, objectFit: 'contain', display: 'block' }}
            />
            <div style={{ marginTop: 10, display: 'flex', gap: 16, alignItems: 'baseline' }}>
              <span style={{ fontFamily: V2_FONTS.SERIF, fontSize: 28, fontWeight: 700, color: V2_COLORS.teal }}>
                纹理感知 QEM
              </span>
              <span style={{ fontFamily: V2_FONTS.MONO, fontSize: 14, color: V2_COLORS.muted }}>
                minAng 25.34° · {cur.qem_ms.toFixed(1)} ms
              </span>
            </div>
          </div>
        </div>
      )}

      <Hud
        levelText="ARENA · 等面数同步转台 (10,796 TRIS)"
        cpuMsText={`REMESH ${cur.remesh_ms.toFixed(1)} / QEM ${cur.qem_ms.toFixed(1)} ms`}
        delay={76}
      />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
