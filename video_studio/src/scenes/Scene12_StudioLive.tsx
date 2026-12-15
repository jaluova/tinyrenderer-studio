import React from 'react';
import { OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 0, end: 360, text: '打开在线 TinyRenderer Studio 2.0：左键顺滑拖拽旋转、Alt/舞台打光实时改变光源方向，并开启双通道 X-Ray 实时剖切。' },
  { start: 360, end: 680, text: '切换「算法对比实验」工作区，在同一像素坐标系下左右拉动卷帘对照 QEM 与 UV 重投影修复。' },
  { start: 680, end: 995, text: '进入「数据与性能看板」，悬停散点实时联动右侧模型实拍缩略图与五维能力雷达；同时配套本地 SDL2 原生查看器。' },
];

export const Scene12_StudioLive: React.FC = () => {
  const frame = useCurrentFrame(); // 0..1000
  const activeTab = frame < 360 ? 0 : frame < 680 ? 1 : 2;

  const tabsMeta = [
    {
      badge: 'WORKSPACE 01 · 3D 渲染舞台',
      desc: 'WASM + Canvas 2D putImageData · 旋转 / 舞台打光 / X-Ray 双通道剖切',
    },
    {
      badge: 'WORKSPACE 02 · 算法对比实验',
      desc: '预设实验卷帘 + 同岛重心 UV 修复 30.12% → 6.18%',
    },
    {
      badge: 'WORKSPACE 03 · 数据与性能看板',
      desc: '纯离线原生 SVG 帕累托轨迹 · 五维能力雷达即时联动',
    },
  ];

  return (
    <EditorialStage theme="dark" chapter={SCENE_RANGES.s12.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          top: 86,
          left: 88,
          right: 88,
          bottom: 114,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {/* Top Strip: Browser URL + Active Workspace Tag + SDL2 Companion Note */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span
              style={{
                padding: '6px 14px',
                backgroundColor: COLORS.DARK_SURFACE,
                border: `1px solid ${COLORS.DARK_BLUE}`,
                borderRadius: 4,
                fontFamily: FONTS.MONO,
                fontSize: 13.5,
                fontWeight: 700,
                color: COLORS.DARK_BLUE,
              }}
            >
              {tabsMeta[activeTab].badge}
            </span>
            <span style={{ fontSize: 16.5, color: COLORS.DARK_INK }}>{tabsMeta[activeTab].desc}</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              fontFamily: FONTS.MONO,
              fontSize: 13.5,
              color: COLORS.DARK_GRAY,
            }}
          >
            <span>SDL2 原生查看器：640×640 @ 41–46 ms (Zero GL)</span>
            <span style={{ color: COLORS.DARK_TEAL }}>https://cg.alpharho.top/</span>
          </div>
        </div>

        {/* Architectural Chrome Window Container (1440x900 16:10 -> fitted cleanly inside 1280x800) */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              width: 1184,
              height: 740,
              borderRadius: 8,
              overflow: 'hidden',
              border: `1.5px solid ${COLORS.DARK_RULE}`,
              backgroundColor: '#0C0E13',
              boxShadow: '0 24px 72px rgba(0, 0, 0, 0.65)',
              position: 'relative',
            }}
          >
            <Sequence from={0} durationInFrames={360}>
              <OffthreadVideo
                src={staticFile('media/clips/tab1_stage.mp4')}
                playbackRate={0.97}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </Sequence>
            <Sequence from={360} durationInFrames={320}>
              <OffthreadVideo
                src={staticFile('media/clips/tab2_lab.mp4')}
                playbackRate={0.88}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </Sequence>
            <Sequence from={680} durationInFrames={320}>
              <OffthreadVideo
                src={staticFile('media/clips/tab3_analytics.mp4')}
                playbackRate={0.88}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </Sequence>
          </div>
        </div>
      </div>
    </EditorialStage>
  );
};
