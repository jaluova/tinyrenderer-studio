import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { V2_AUDIO_FILE } from './audioConfig';
import { ChapterProgressBar } from './components/ChapterProgressBar';
import { V2_COLORS } from './design/tokens';
import { HookSample } from './samples/HookSample';
import { L3TriangleSample } from './samples/L3TriangleSample';
import { PaperAliveSample } from './samples/PaperAliveSample';
import { ShotAnalyticsClip } from './shots/ShotAnalyticsClip';
import { ShotApollo } from './shots/ShotApollo';
import { ShotArenaIntro } from './shots/ShotArenaIntro';
import { ShotCodePipeline } from './shots/ShotCodePipeline';
import { ShotFinale } from './shots/ShotFinale';
import { ShotL1_Point } from './shots/ShotL1_Point';
import { ShotL2_Line } from './shots/ShotL2_Line';
import { ShotL4_Mesh } from './shots/ShotL4_Mesh';
import { ShotL5_NoZBuf } from './shots/ShotL5_NoZBuf';
import { ShotL6_ZBuf } from './shots/ShotL6_ZBuf';
import { ShotL7_Light } from './shots/ShotL7_Light';
import { ShotL8_Texture } from './shots/ShotL8_Texture';
import { ShotL9_Normal } from './shots/ShotL9_Normal';
import { ShotLabClip } from './shots/ShotLabClip';
import { ShotOneCore } from './shots/ShotOneCore';
import { ShotOutro } from './shots/ShotOutro';
import { ShotR1_Persp } from './shots/ShotR1_Persp';
import { ShotR2_Clip } from './shots/ShotR2_Clip';
import { ShotR3_UV } from './shots/ShotR3_UV';
import { ShotReveal } from './shots/ShotReveal';
import { ShotScoreboard } from './shots/ShotScoreboard';
import { ShotStudioStage } from './shots/ShotStudioStage';
import { ShotTrio } from './shots/ShotTrio';
import { SHOT_MAP, SHOTS } from './timeline';

const SHOT_COMPONENTS: Record<string, React.FC> = {
  hook: HookSample,
  l1_point: ShotL1_Point,
  l2_line: ShotL2_Line,
  l3_triangle: L3TriangleSample,
  l4_mesh: ShotL4_Mesh,
  l5_nozbuf: ShotL5_NoZBuf,
  l6_zbuf: ShotL6_ZBuf,
  l7_light: ShotL7_Light,
  l8_texture: ShotL8_Texture,
  l9_normal: ShotL9_Normal,
  finale: ShotFinale,
  reveal: ShotReveal,
  studio_stage: ShotStudioStage,
  one_core: ShotOneCore,
  code_pipeline: ShotCodePipeline,
  r1_persp: ShotR1_Persp,
  r2_clip: ShotR2_Clip,
  lab_clip: ShotLabClip,
  r3_uv: ShotR3_UV,
  arena_intro: ShotArenaIntro,
  scoreboard: ShotScoreboard,
  paper_alive: PaperAliveSample,
  analytics_clip: ShotAnalyticsClip,
  apollo: ShotApollo,
  trio: ShotTrio,
  outro: ShotOutro,
};

export const FullFilmV2: React.FC = () => {
  const frame = useCurrentFrame();
  const paperShot = SHOT_MAP.paper_alive;
  const isPaper = Boolean(
    paperShot && frame >= paperShot.from && frame < paperShot.from + paperShot.dur,
  );

  return (
    <AbsoluteFill style={{ backgroundColor: V2_COLORS.void }}>
      {SHOTS.map((shot) => {
        const Comp = SHOT_COMPONENTS[shot.id];
        if (!Comp) {
          throw new Error(`Missing shot component for timeline id: ${shot.id}`);
        }
        return (
          <Sequence key={shot.id} from={shot.from} durationInFrames={shot.dur} name={shot.id}>
            <Comp />
          </Sequence>
        );
      })}
      <ChapterProgressBar
        theme={isPaper ? 'paper' : 'dark'}
        hideBeforeFrame={SHOT_MAP.l1_point.from}
        fadeOutAtFrame={SHOT_MAP.outro.from}
      />
      <Audio src={staticFile(V2_AUDIO_FILE)} />
    </AbsoluteFill>
  );
};
