import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { GlobalProgressHairline } from './components/EditorialChrome';
import { SCENE_RANGES } from './design/tokens';
import { Scene01_Intro } from './scenes/Scene01_Intro';
import { Scene02_Architecture } from './scenes/Scene02_Architecture';
import { Scene03_RasterExplain } from './scenes/Scene03_RasterExplain';
import { Scene04_HeroTurntable } from './scenes/Scene04_HeroTurntable';
import { Scene05_SevenModes } from './scenes/Scene05_SevenModes';
import { Scene06_NumericalEdgeCases } from './scenes/Scene06_NumericalEdgeCases';
import { Scene07_ShadingAblations } from './scenes/Scene07_ShadingAblations';
import { Scene08_Phase2Thesis } from './scenes/Scene08_Phase2Thesis';
import { Scene09_ThreeWayShowdown } from './scenes/Scene09_ThreeWayShowdown';
import { Scene10_AnimatedAnalytics } from './scenes/Scene10_AnimatedAnalytics';
import { Scene11_ApolloCAD } from './scenes/Scene11_ApolloCAD';
import { Scene12_StudioLive } from './scenes/Scene12_StudioLive';
import { Scene13_Closing } from './scenes/Scene13_Closing';

export const TinyRendererDemo: React.FC = () => {
  return (
    <AbsoluteFill>
      <Audio src={staticFile('audio/soundtrack.wav')} volume={1} />

      <Sequence from={SCENE_RANGES.s01.from} durationInFrames={SCENE_RANGES.s01.dur}>
        <Scene01_Intro />
      </Sequence>
      <Sequence from={SCENE_RANGES.s02.from} durationInFrames={SCENE_RANGES.s02.dur}>
        <Scene02_Architecture />
      </Sequence>
      <Sequence from={SCENE_RANGES.s03.from} durationInFrames={SCENE_RANGES.s03.dur}>
        <Scene03_RasterExplain />
      </Sequence>
      <Sequence from={SCENE_RANGES.s04.from} durationInFrames={SCENE_RANGES.s04.dur}>
        <Scene04_HeroTurntable />
      </Sequence>
      <Sequence from={SCENE_RANGES.s05.from} durationInFrames={SCENE_RANGES.s05.dur}>
        <Scene05_SevenModes />
      </Sequence>
      <Sequence from={SCENE_RANGES.s06.from} durationInFrames={SCENE_RANGES.s06.dur}>
        <Scene06_NumericalEdgeCases />
      </Sequence>
      <Sequence from={SCENE_RANGES.s07.from} durationInFrames={SCENE_RANGES.s07.dur}>
        <Scene07_ShadingAblations />
      </Sequence>
      <Sequence from={SCENE_RANGES.s08.from} durationInFrames={SCENE_RANGES.s08.dur}>
        <Scene08_Phase2Thesis />
      </Sequence>
      <Sequence from={SCENE_RANGES.s09.from} durationInFrames={SCENE_RANGES.s09.dur}>
        <Scene09_ThreeWayShowdown />
      </Sequence>
      <Sequence from={SCENE_RANGES.s10.from} durationInFrames={SCENE_RANGES.s10.dur}>
        <Scene10_AnimatedAnalytics />
      </Sequence>
      <Sequence from={SCENE_RANGES.s11.from} durationInFrames={SCENE_RANGES.s11.dur}>
        <Scene11_ApolloCAD />
      </Sequence>
      <Sequence from={SCENE_RANGES.s12.from} durationInFrames={SCENE_RANGES.s12.dur}>
        <Scene12_StudioLive />
      </Sequence>
      <Sequence from={SCENE_RANGES.s13.from} durationInFrames={SCENE_RANGES.s13.dur}>
        <Scene13_Closing />
      </Sequence>

      <GlobalProgressHairline />
    </AbsoluteFill>
  );
};
