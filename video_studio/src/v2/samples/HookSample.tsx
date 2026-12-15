import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import hookAnchor from '../../../public/media/v2/hook_anchor.json';
import { KineticTitle } from '../components/KineticTitle';
import { PixelGrid } from '../components/PixelGrid';
import { FPS, V2_COLORS, V2_FONTS, VIDEO_H, VIDEO_W } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO } from '../lib/beat';

const ANCHOR_X = hookAnchor.x + 0.5;
const ANCHOR_Y = hookAnchor.y + 0.5;
const IMG_SIZE = hookAnchor.width; // 2048
const FINAL_IMG_H = 980;
const FINAL_SCALE = FINAL_IMG_H / IMG_SIZE; // ~0.4785156

const CX = VIDEO_W / 2; // 960
const CY = VIDEO_H / 2; // 540

// When centered on screen at final scale, where does anchor land?
const ANCHOR_CENTERED_X = CX + (ANCHOR_X - IMG_SIZE / 2) * FINAL_SCALE;
const ANCHOR_CENTERED_Y = CY + (ANCHOR_Y - IMG_SIZE / 2) * FINAL_SCALE;

export const HookSample: React.FC = () => {
  const frame = useCurrentFrame(); // 0..480

  // 1. Single pixel ignite at Beat 1 (f20)
  const pixelEnter = crispSpring(frame, 20);
  const coordFadeIn = crispSpring(frame, 40);
  const coordFadeOut = interpolate(frame, [78, 92], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const coordOpacity = Math.min(coordFadeIn, coordFadeOut);

  const label1 = `PIXEL (${hookAnchor.x}, ${hookAnchor.y})`;
  const label2 = `RGB(${hookAnchor.rgb.join(', ')})`;
  const chars1 = Math.floor(interpolate(frame, [40, 68], [0, label1.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const chars2 = Math.floor(interpolate(frame, [66, 98], [0, label2.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

  // 2. Square aperture reveals surrounding pixels (f80..140)
  const apertureT = interpolate(frame, [80, 140], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });
  const halfApertureW = interpolate(apertureT, [0, 1], [30, CX + 40]);
  const halfApertureH = interpolate(apertureT, [0, 1], [30, CY + 40]);

  // 3. Log-space zoom pullout (f80..260) from 60x down to FINAL_SCALE
  const zoomT = crispSpring(frame, 80, 180);
  const settleSpring = crispSpring(frame, 260);
  // Subtle spring settle pulse around f260..300 before settling cleanly at 1.0
  const settlePulse =
    frame >= 260
      ? 1 - 0.025 * Math.sin((1 - settleSpring) * Math.PI * 1.4) * (1 - settleSpring)
      : 1;

  // Gentle right shift (f300..420) + subtle continuous drift (f300..480)
  const shiftT = crispSpring(frame, 300);
  const continuousPush = interpolate(frame, [300, 480], [1.0, 1.03], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const baseScale = Math.exp(Math.log(60) * (1 - zoomT) + Math.log(FINAL_SCALE) * zoomT);
  const scale = baseScale * settlePulse * continuousPush;

  // Same zoomT tracks anchor from viewport center to resting center, then shifts right at f300
  const anchorScreenX =
    interpolate(zoomT, [0, 1], [CX, ANCHOR_CENTERED_X]) + shiftT * 310;
  const anchorScreenY = interpolate(zoomT, [0, 1], [CY, ANCHOR_CENTERED_Y]);

  const imgLeft = anchorScreenX - ANCHOR_X * scale;
  const imgTop = anchorScreenY - ANCHOR_Y * scale;

  // Grid fades out cleanly once pixel cell size drops below 10px
  const gridOpacity = interpolate(scale, [3, 10], [0, 0.9], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }) * apertureT;

  // Isolated hero pixel crossfades cleanly into rasterized bitmap as aperture opens
  const isolatedPixelOpacity = interpolate(frame, [84, 110], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  // Title + Subtitle reveal on left (f312+)
  const eyebrowT = crispSpring(frame, 314);
  const subT = crispSpring(frame, 344);
  const ruleW = crispSpring(frame, 332);

  // Subtle closing dim at f440..480
  const sceneDim = interpolate(frame, [440, 480], [1, 0.14], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_OUT_EXPO,
  });

  return (
    <AbsoluteFill style={{ backgroundColor: V2_COLORS.void, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, opacity: sceneDim }}>
        {/* Scaled Pure-CPU Raster Image */}
        {frame >= 80 && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: IMG_SIZE,
              height: IMG_SIZE,
              transform: `translate3d(${imgLeft}px, ${imgTop}px, 0) scale(${scale})`,
              transformOrigin: '0 0',
              opacity: apertureT,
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
        )}

        {/* Aperture Dark Mask (f80..140) */}
        {frame >= 80 && frame < 145 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              clipPath: `polygon(
                0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%,
                ${CX - halfApertureW}px ${CY - halfApertureH}px,
                ${CX - halfApertureW}px ${CY + halfApertureH}px,
                ${CX + halfApertureW}px ${CY + halfApertureH}px,
                ${CX + halfApertureW}px ${CY - halfApertureH}px,
                ${CX - halfApertureW}px ${CY - halfApertureH}px
              )`,
              backgroundColor: V2_COLORS.void,
            }}
          />
        )}

        {/* Pixel Grid aligned to image pixel grid */}
        <PixelGrid
          cellSize={scale}
          offsetX={imgLeft}
          offsetY={imgTop}
          lineColor="rgba(236, 232, 223, 0.16)"
          opacity={gridOpacity}
        />

        {/* Single Isolated Hero Pixel (f20..110) */}
        {frame >= 20 && isolatedPixelOpacity > 0.01 && (
          <div
            style={{
              position: 'absolute',
              left: anchorScreenX - (scale / 2),
              top: anchorScreenY - (scale / 2),
              width: Math.max(4, scale),
              height: Math.max(4, scale),
              opacity: pixelEnter * isolatedPixelOpacity,
              transform: `scale(${0.2 + 0.8 * pixelEnter})`,
              backgroundColor: hookAnchor.hex,
              boxShadow: '0 0 38px rgba(95, 253, 255, 0.18)',
            }}
          />
        )}

        {/* Monospace Pixel Coordinate & RGB Callout (f40..120) */}
        {coordOpacity > 0.01 && (
          <div
            style={{
              position: 'absolute',
              left: CX + 54,
              top: CY - 24,
              opacity: coordOpacity,
              fontFamily: V2_FONTS.MONO,
              fontSize: 16,
              lineHeight: 1.6,
              letterSpacing: '0.06em',
              color: V2_COLORS.ink,
              pointerEvents: 'none',
            }}
          >
            <div>{label1.slice(0, chars1)}</div>
            <div style={{ color: V2_COLORS.teal }}>{label2.slice(0, chars2)}</div>
          </div>
        )}

        {/* Left Editorial Title Lockup (f312..480) */}
        {frame >= 312 && (
          <div
            style={{
              position: 'absolute',
              left: 112,
              top: 348,
              width: 720,
              zIndex: 10,
            }}
          >
            <div
              style={{
                fontFamily: V2_FONTS.MONO,
                fontSize: 14,
                letterSpacing: '0.18em',
                color: V2_COLORS.teal,
                opacity: eyebrowT,
                transform: `translateY(${(1 - eyebrowT) * 14}px)`,
                marginBottom: 18,
              }}
            >
              100% PURE-CPU C++17 SOFTWARE RASTERIZER
            </div>

            <KineticTitle
              text="TinyRenderer"
              startFrame={318}
              staggerFrames={2}
              fontSize={98}
              color={V2_COLORS.ink}
            />

            <div
              style={{
                marginTop: 26,
                width: `${110 * ruleW}px`,
                height: 2,
                backgroundColor: V2_COLORS.teal,
              }}
            />

            <div
              style={{
                marginTop: 28,
                fontFamily: V2_FONTS.SANS,
                fontSize: 30,
                fontWeight: 400,
                lineHeight: 1.55,
                color: V2_COLORS.ink,
                opacity: subT * 0.92,
                transform: `translateY(${(1 - subT) * 18}px)`,
              }}
            >
              没有 GPU。
              <br />
              每个像素都由 CPU 一笔一笔算出来。
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const HOOK_DURATION_IN_FRAMES = FPS * 16; // 480 frames
