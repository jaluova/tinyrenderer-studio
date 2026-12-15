import React from 'react';
import { Composition } from 'remotion';
import { TinyRendererDemo } from './Composition';
import { FPS, TOTAL_FRAMES, VIDEO_H, VIDEO_W } from './design/tokens';
import { FullFilmV2 } from './v2/FullFilm';
import { HookSample } from './v2/samples/HookSample';
import { L3TriangleSample } from './v2/samples/L3TriangleSample';
import { PaperAliveSample } from './v2/samples/PaperAliveSample';
import { ShotCodePipelinePreview } from './v2/shots/ShotCodePipeline';
import { TOTAL_V2_FRAMES } from './v2/timeline';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TinyRendererDemo"
        component={TinyRendererDemo}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={VIDEO_W}
        height={VIDEO_H}
      />
      <Composition
        id="TinyRendererDemoV2"
        component={FullFilmV2}
        durationInFrames={TOTAL_V2_FRAMES}
        fps={FPS}
        width={VIDEO_W}
        height={VIDEO_H}
      />
      <Composition
        id="V2-Hook"
        component={HookSample}
        durationInFrames={480}
        fps={FPS}
        width={VIDEO_W}
        height={VIDEO_H}
      />
      <Composition
        id="V2-L3Triangle"
        component={L3TriangleSample}
        durationInFrames={400}
        fps={FPS}
        width={VIDEO_W}
        height={VIDEO_H}
      />
      <Composition
        id="V2-PaperAlive"
        component={PaperAliveSample}
        durationInFrames={400}
        fps={FPS}
        width={VIDEO_W}
        height={VIDEO_H}
      />
      <Composition
        id="V2-CodePipeline"
        component={ShotCodePipelinePreview}
        durationInFrames={960}
        fps={FPS}
        width={VIDEO_W}
        height={VIDEO_H}
      />
    </>
  );
};
