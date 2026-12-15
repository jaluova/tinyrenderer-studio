import React from 'react';
import { OffthreadVideo, staticFile } from 'remotion';
import { BrowserFrame } from '../components/BrowserFrame';
import { Hud } from '../components/Hud';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';

const SUBS: SubtitleCue[] = [
  { start: 10, end: 112, text: '在在线分析页，鼠标悬停就能直接对比每一维指标。' },
];

export const ShotAnalyticsClip: React.FC = () => {
  return (
    <ShotShell dur={120} theme="dark" pushEnd={1.03}>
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
        <BrowserFrame urlText="https://cg.alpharho.top/#analytics" width={1260} height={788}>
          <OffthreadVideo
            src={staticFile('media/clips/tab3_analytics.mp4')}
            trimBefore={105}
            trimAfter={225}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </BrowserFrame>
      </div>

      <Hud levelText="LIVE STUDIO 2.0 · PARETO ANALYTICS" cpuMsText="10 VARIANTS · LIVE RADAR" delay={0} />
      <Subtitle cues={SUBS} theme="dark" bottom={42} />
    </ShotShell>
  );
};
