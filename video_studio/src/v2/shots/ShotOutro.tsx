import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import hookAnchor from '../../../public/media/v2/hook_anchor.json';
import { PixelGrid } from '../components/PixelGrid';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS, VIDEO_H, VIDEO_W } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';

const ANCHOR_X = hookAnchor.x + 0.5;
const ANCHOR_Y = hookAnchor.y + 0.5;
const IMG_SIZE = hookAnchor.width; // 2048
const START_H = 920;
const START_SCALE = START_H / IMG_SIZE; // ~0.4492

const CX = VIDEO_W / 2;
const CY = VIDEO_H / 2;
const ANCHOR_INIT_X = CX + (ANCHOR_X - IMG_SIZE / 2) * START_SCALE;
const ANCHOR_INIT_Y = CY + (ANCHOR_Y - IMG_SIZE / 2) * START_SCALE;

const SUBS: SubtitleCue[] = [
  { start: 10, end: 114, text: '从一颗像素开始，在 CPU 里算完整个世界。' },
];

export const ShotOutro: React.FC = () => {
  const frame = useCurrentFrame(); // 0..160
  const fadeIn = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  // Reverse log-space zoom into single highlight pixel (f16..112)
  const zoomInT = crispSpring(frame, 16, 96);
  const scale = Math.exp(Math.log(START_SCALE) * (1 - zoomInT) + Math.log(60) * zoomInT);

  const anchorScreenX = interpolate(zoomInT, [0, 1], [ANCHOR_INIT_X, CX]);
  const anchorScreenY = interpolate(zoomInT, [0, 1], [ANCHOR_INIT_Y, CY]);

  const imgLeft = anchorScreenX - ANCHOR_X * scale;
  const imgTop = anchorScreenY - ANCHOR_Y * scale;

  // Iris / square aperture closing around center pixel (f72..118)
  const closeT = interpolate(frame, [72, 118], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const halfW = interpolate(closeT, [0, 1], [CX + 40, 30]);
  const halfH = interpolate(closeT, [0, 1], [CY + 40, 30]);

  const gridOpacity =
    interpolate(scale, [4, 12], [0, 0.85], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) *
    (1 - closeT);

  // Final isolated pixel dims cleanly to zero over f120..150, then 10f pure black (f150..160)
  const loneOpacity = interpolate(frame, [104, 116, 120, 150], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  return (
    <AbsoluteFill style={{ backgroundColor: V2_COLORS.void, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, opacity: fadeIn }}>
        {/* Scaled Pure-CPU Raster Image */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: IMG_SIZE,
            height: IMG_SIZE,
            transform: `translate3d(${imgLeft}px, ${imgTop}px, 0) scale(${scale})`,
            transformOrigin: '0 0',
            opacity: 1 - loneOpacity * 0.9,
          }}
        >
          <Img
            src={staticFile('media/v2/hook_2048.png')}
            style={{
              width: IMG_SIZE,
              height: IMG_SIZE,
              display: 'block',
              imageRendering: 'pixelated',
            }}
          />
        </div>

        {/* Closing Aperture Mask */}
        {frame >= 72 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              clipPath: `polygon(
                0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%,
                ${CX - halfW}px ${CY - halfH}px,
                ${CX - halfW}px ${CY + halfH}px,
                ${CX + halfW}px ${CY + halfH}px,
                ${CX + halfW}px ${CY - halfH}px,
                ${CX - halfW}px ${CY - halfH}px
              )`,
              backgroundColor: V2_COLORS.void,
            }}
          />
        )}

        <PixelGrid
          cellSize={scale}
          offsetX={imgLeft}
          offsetY={imgTop}
          lineColor="rgba(236, 232, 223, 0.14)"
          opacity={gridOpacity}
        />

        {/* Lone Highlight Pixel fading to zero */}
        {frame >= 104 && loneOpacity > 0.005 && (
          <div
            style={{
              position: 'absolute',
              left: CX - 30,
              top: CY - 30,
              width: 60,
              height: 60,
              opacity: loneOpacity,
              backgroundColor: hookAnchor.hex,
              boxShadow: '0 0 36px rgba(95, 253, 255, 0.18)',
            }}
          />
        )}

        {/* Quiet End Signature before blackout */}
        {frame >= 115 && frame < 152 && (
          <div
            style={{
              position: 'absolute',
              left: CX + 52,
              top: CY - 12,
              opacity: loneOpacity,
              fontFamily: V2_FONTS.MONO,
              fontSize: 14,
              letterSpacing: '0.1em',
              color: V2_COLORS.muted,
            }}
          >
            EOF · ({hookAnchor.x}, {hookAnchor.y}) → 0
          </div>
        )}
      </div>

      <Subtitle cues={SUBS} theme="dark" />
    </AbsoluteFill>
  );
};
