import React from 'react';
import { OffthreadVideo, staticFile } from 'remotion';
import { BrowserFrame } from '../components/BrowserFrame';
import { Hud } from '../components/Hud';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';

const SUBS: SubtitleCue[] = [
  { start: 8, end: 112, text: '这些消融对比，也能在 Studio 实验室自己拉着看。' },
];

export const ShotLabClip: React.FC = () => {
  return (
    <ShotShell dur={120} theme="dark" pushEnd={1.04} fadeInFrames={8} fadeOutFrames={8}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingBottom: 42,
        }}
      >
        <div style={{ transform: 'scale(1.04)' }}>
          <BrowserFrame urlText="https://cg.alpharho.top/#lab" width={1260} height={788}>
            <OffthreadVideo
              src={staticFile('media/clips/tab2_lab.mp4')}
              trimBefore={0}
              trimAfter={120}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </BrowserFrame>
        </div>
      </div>

      <Hud levelText="LIVE STUDIO 2.0 · ABLATION LAB" cpuMsText="INTERACTIVE CURTAIN" delay={0} />
      <Subtitle cues={SUBS} theme="dark" bottom={42} />
    </ShotShell>
  );
};
