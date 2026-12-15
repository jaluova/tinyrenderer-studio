import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 10, end: 195, text: '进入核心研究命题：在同等 10,796 个三角面片预算下，更接近正三角形的网格就一定更好吗？' },
];

export const Scene08_Phase2Thesis: React.FC = () => {
  const frame = useCurrentFrame(); // 0..200
  const { fps } = useVideoConfig();

  const titleSpr = spring({ frame: frame - 8, fps, config: { damping: 22, stiffness: 90 } });
  const ruleW = interpolate(frame, [20, 75], [0, 560], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const subSpr = spring({ frame: frame - 38, fps, config: { damping: 20, stiffness: 100 } });

  return (
    <EditorialStage theme="paper" chapter={SCENE_RANGES.s08.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 180px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontFamily: FONTS.MONO,
            fontSize: 16,
            letterSpacing: '0.16em',
            color: COLORS.BLUE,
            fontWeight: 700,
            marginBottom: 24,
            opacity: titleSpr,
          }}
        >
          PHASE 2 · CORE RESEARCH QUESTION
        </div>

        <h1
          style={{
            margin: 0,
            fontFamily: FONTS.SERIF,
            fontSize: 68,
            lineHeight: 1.22,
            color: COLORS.INK,
            fontWeight: 700,
            opacity: titleSpr,
            transform: `translateY(${(1 - titleSpr) * 24}px)`,
          }}
        >
          三角形越规则，视觉就越好吗？
        </h1>

        <div style={{ width: ruleW, height: 2, backgroundColor: COLORS.BLUE, margin: '34px 0' }} />

        <div
          style={{
            fontSize: 26,
            color: COLORS.GRAY,
            lineHeight: 1.6,
            maxWidth: 980,
            opacity: subSpr,
            transform: `translateY(${(1 - subSpr) * 16}px)`,
          }}
        >
          我们将原版 <strong style={{ color: COLORS.INK, fontFamily: FONTS.MONO }}>15,452</strong> 面战损头盔严格锁定至{' '}
          <strong style={{ color: COLORS.BLUE, fontFamily: FONTS.MONO }}>10,796</strong> 三角面预算，
          <br />
          对照「各向同性均匀重网格」与「保纹理 QEM 二次误差减面」。
        </div>
      </div>
    </EditorialStage>
  );
};
