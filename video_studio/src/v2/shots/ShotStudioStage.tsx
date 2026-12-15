import React from 'react';
import { OffthreadVideo, staticFile, useCurrentFrame } from 'remotion';
import { BrowserFrame } from '../components/BrowserFrame';
import { Hud } from '../components/Hud';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, easeProgress } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 15, end: 352, text: 'C++ 核心编译成 WASM，拖拽、打光、剖切全部原地计算。' },
];

// Exact observed action windows inside tab1_stage.mp4 (352 frames @ 30fps)
const ANNOTATIONS = [
  { start: 8, end: 112, code: '01 · 拖拽旋转', sub: 'Orbital Camera in WASM' },
  { start: 112, end: 192, code: '02 · 实时拖光源', sub: 'Dynamic Light Vector' },
  { start: 192, end: 352, code: '03 · X-Ray 剖切', sub: 'Wireframe / Normal Split' },
];

export const ShotStudioStage: React.FC = () => {
  const frame = useCurrentFrame(); // 0..360
  const active = ANNOTATIONS.find((a) => frame >= a.start && frame <= a.end);

  const actOpacity = active
    ? Math.min(
        crispSpring(frame, active.start),
        1 - easeProgress(frame, active.end - 6, active.end),
      )
    : 0;

  return (
    <ShotShell dur={360} theme="dark" pushEnd={1.025}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingLeft: 180,
          paddingBottom: 42,
        }}
      >
        <BrowserFrame urlText="https://cg.alpharho.top/" width={1180} height={738}>
          <OffthreadVideo
            src={staticFile('media/clips/tab1_stage.mp4')}
            playbackRate={0.97}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </BrowserFrame>
      </div>

      {/* Synchronized Action Callout Line on Open Left Margin */}
      {active && actOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: 64,
            top: 440,
            opacity: actOpacity,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            pointerEvents: 'none',
            zIndex: 25,
          }}
        >
          <div style={{ width: 28, height: 2, backgroundColor: V2_COLORS.teal }} />
          <div>
            <div style={{ fontFamily: V2_FONTS.SANS, fontSize: 22, fontWeight: 600, color: V2_COLORS.ink }}>
              {active.code}
            </div>
            <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 13, color: V2_COLORS.muted, marginTop: 4 }}>
              {active.sub}
            </div>
          </div>
        </div>
      )}

      <Hud
        levelText="LIVE STUDIO 2.0 · 3D STAGE"
        cpuMsText="CANVAS 2D · NO WEBGL"
        delay={4}
      />
      <Subtitle cues={SUBS} theme="dark" bottom={42} />
    </ShotShell>
  );
};
