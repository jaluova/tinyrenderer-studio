import React from 'react';
import { evolvePath } from '@remotion/paths';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import fig6Data from '../../../public/media/v2/paper_fig6.json';
import { Stamp } from '../components/Stamp';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS, VIDEO_H, VIDEO_W } from '../design/tokens';
import { crispSpring, EASE_OUT_EXPO, easeProgress } from '../lib/beat';

const PAGE_W = fig6Data.pageWidth;   // 1654
const PAGE_H = fig6Data.pageHeight;  // 2339
const BBOX = fig6Data.plotBBox;      // { x0: 216, x1: 721, y0: 877, y1: 1287, width: 505, height: 410 }

// Tight Fig 6a card crop in PDF page coordinates (includes title & axis captions cleanly)
const CARD_X = 148;
const CARD_Y = 834;
const CARD_W = 602;
const CARD_H = 512;

const PLOT_CENTER_X = (BBOX.x0 + BBOX.x1) / 2; // 468.5
const PLOT_CENTER_Y = (BBOX.y0 + BBOX.y1) / 2; // 1082

const CX = VIDEO_W / 2; // 960
const CY = 505;         // slightly above vertical center to leave generous room for bottom subtitle

const SUBS: SubtitleCue[] = [
  { start: 15, end: 112, text: '报告里的这张图，' },
  { start: 116, end: 236, text: '每个点都是一次真实的 CPU 渲染实验。' },
  { start: 240, end: 392, text: '同样 10,796 个面，QEM 的几何误差低了 4.5 倍。' },
];

// Data -> page pixel coordinate mapping matching Matplotlib Fig 6a exactly
const toPageX = (val: number) => {
  const [xmin, xmax] = fig6Data.xDomain;
  return BBOX.x0 + ((val - xmin) / (xmax - xmin)) * BBOX.width;
};
const toPageY = (val: number) => {
  const [ymin, ymax] = fig6Data.yDomain;
  return BBOX.y1 - ((val - ymin) / (ymax - ymin)) * BBOX.height;
};

// Stagger order & clean non-overlapping Chinese label offsets in page SVG coords
const LABEL_OFFSETS: Record<string, { dx: number; dy: number; anchor: 'start' | 'end' }> = {
  helmet_original: { dx: 13, dy: -4, anchor: 'start' },
  helmet_qem_matched: { dx: 14, dy: 4, anchor: 'start' },
  helmet_remesh_coarse_uvproj: { dx: -14, dy: -11, anchor: 'end' },
  helmet_remesh_matched_uvproj: { dx: 12, dy: -12, anchor: 'start' },
  helmet_remesh_dense_uvproj: { dx: -15, dy: -2, anchor: 'end' },
  helmet_qem_low: { dx: 12, dy: 4, anchor: 'start' },
};

export const PaperAliveSample: React.FC = () => {
  const frame = useCurrentFrame(); // 0..400

  // 1. Report page slides up cleanly from below (f0..42)
  const slideUp = crispSpring(frame, 0);
  const slideOffsetY = (1 - slideUp) * 140;

  // 2. Camera pushes into Fig 6 (~2.25x relative zoom: scale 0.50 -> 1.15)
  const pushT = easeProgress(frame, 42, 136);
  const holdPush = interpolate(frame, [240, 400], [1.0, 1.03], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const baseScale = interpolate(pushT, [0, 1], [0.50, 1.15]) * holdPush;

  // Target in page pixels moves smoothly from page visual center toward Fig 6a plot center
  const targetPageX = interpolate(pushT, [0, 1], [PAGE_W / 2, PLOT_CENTER_X]);
  const targetPageY = interpolate(pushT, [0, 1], [PAGE_H * 0.45, PLOT_CENTER_Y]);

  const pageLeft = CX - targetPageX * baseScale;
  const pageTop = CY - targetPageY * baseScale + slideOffsetY;

  // 3. Card lifts from the paper (f126..168): backdrop dims, card pops scale 1.00 -> 1.06
  const liftT = easeProgress(frame, 126, 168);
  const backdropOpacity = interpolate(liftT, [0, 1], [1, 0.16]);
  const cardScale = 1 + 0.06 * liftT;
  const cardShadowAlpha = 0.08 + 0.16 * liftT;

  // 4. Static Matplotlib image crossfades into clean SVG axes + animated scatter points
  const svgReveal = easeProgress(frame, 166, 206);
  const axisDraw = easeProgress(frame, 162, 198);

  const qemPt = fig6Data.points.find((p) => p.variant === 'helmet_qem_matched')!;
  const remeshPt = fig6Data.points.find((p) => p.variant === 'helmet_remesh_coarse_uvproj')!;
  const xQ = toPageX(qemPt.x);
  const yQ = toPageY(qemPt.y);
  const xR = toPageX(remeshPt.x);
  const yR = toPageY(remeshPt.y);

  const linkDraw = easeProgress(frame, 242, 276);
  const linkPath = `M ${xR} ${yR} L ${xQ} ${yQ}`;
  const linkEvo = evolvePath(linkDraw, linkPath);

  const calloutT = crispSpring(frame, 266);
  const pulsePhase = Math.max(0, (frame - 266) % 42) / 42;
  const pulseActive = frame >= 266;

  // Axes frame path for stroke drawing
  const axesBoxPath = `M ${BBOX.x0} ${BBOX.y0} L ${BBOX.x0} ${BBOX.y1} L ${BBOX.x1} ${BBOX.y1} L ${BBOX.x1} ${BBOX.y0} Z`;
  const axesEvo = evolvePath(axisDraw, axesBoxPath);

  const xTicks = [25, 30, 35, 40];
  const yTicks = [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <AbsoluteFill style={{ backgroundColor: V2_COLORS.paper, overflow: 'hidden' }}>
      {/* Subtle full PDF page layer */}
      <div
        style={{
          position: 'absolute',
          left: pageLeft,
          top: pageTop,
          width: PAGE_W,
          height: PAGE_H,
          transform: `scale(${baseScale})`,
          transformOrigin: '0 0',
          opacity: backdropOpacity * slideUp,
          boxShadow: '0 18px 46px rgba(27, 31, 39, 0.12)',
          backgroundColor: '#FFFFFF',
        }}
      >
        <Img
          src={staticFile('media/v2/paper_fig6_page.png')}
          style={{ width: PAGE_W, height: PAGE_H, display: 'block' }}
        />
      </div>

      {/* Lifted Fig 6a Card Layer (locked to exact PDF page pixel frame) */}
      {frame >= 120 && (
        <div
          style={{
            position: 'absolute',
            left: pageLeft + CARD_X * baseScale,
            top: pageTop + CARD_Y * baseScale,
            width: CARD_W,
            height: CARD_H,
            transform: `scale(${baseScale * cardScale})`,
            transformOrigin: `${PLOT_CENTER_X - CARD_X}px ${PLOT_CENTER_Y - CARD_Y}px`,
            backgroundColor: '#FFFFFF',
            borderRadius: 6,
            boxShadow: `0 ${14 + 22 * liftT}px ${32 + 44 * liftT}px rgba(27, 31, 39, ${cardShadowAlpha})`,
            overflow: 'hidden',
            opacity: interpolate(frame, [120, 132], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: EASE_OUT_EXPO,
            }),
          }}
        >
          {/* Original cropped Matplotlib chart (fades out into vector SVG) */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              overflow: 'hidden',
              opacity: 1 - svgReveal,
            }}
          >
            <Img
              src={staticFile('media/v2/paper_fig6_page.png')}
              style={{
                position: 'absolute',
                left: -CARD_X,
                top: -CARD_Y,
                width: PAGE_W,
                height: PAGE_H,
                maxWidth: 'none',
              }}
            />
          </div>

          {/* Pixel-Matched Vector SVG Replacement */}
          <svg
            width={CARD_W}
            height={CARD_H}
            viewBox={`${CARD_X} ${CARD_Y} ${CARD_W} ${CARD_H}`}
            style={{
              position: 'absolute',
              inset: 0,
              opacity: svgReveal,
            }}
          >
            {/* Header */}
            <text
              x={PLOT_CENTER_X}
              y={860}
              textAnchor="middle"
              fill={V2_COLORS.paperInk}
              fontFamily={V2_FONTS.SERIF}
              fontSize={16}
              fontWeight={700}
            >
              三角形规则度 vs 双向几何误差 (Damaged Helmet)
            </text>

            {/* Gridlines */}
            <g stroke={V2_COLORS.paperRule} strokeWidth={0.75} strokeDasharray="3 3" opacity={0.7}>
              {xTicks.map((t) => {
                const x = toPageX(t);
                return <line key={`gx-${t}`} x1={x} y1={BBOX.y0} x2={x} y2={BBOX.y1} />;
              })}
              {yTicks.map((t) => {
                const y = toPageY(t);
                return <line key={`gy-${t}`} x1={BBOX.x0} y1={y} x2={BBOX.x1} y2={y} />;
              })}
            </g>

            {/* Spine Border Drawn In */}
            <path
              d={axesBoxPath}
              fill="none"
              stroke={V2_COLORS.paperInk}
              strokeWidth={1.1}
              strokeDasharray={axesEvo.strokeDasharray}
              strokeDashoffset={axesEvo.strokeDashoffset}
            />

            {/* Axis Ticks & Labels */}
            {xTicks.map((t) => (
              <g key={`xt-${t}`}>
                <line x1={toPageX(t)} y1={BBOX.y1} x2={toPageX(t)} y2={BBOX.y1 + 4} stroke={V2_COLORS.paperInk} strokeWidth={1} />
                <text
                  x={toPageX(t)}
                  y={BBOX.y1 + 16}
                  textAnchor="middle"
                  fill={V2_COLORS.paperMuted}
                  fontFamily={V2_FONTS.MONO}
                  fontSize={10.5}
                >
                  {t}°
                </text>
              </g>
            ))}
            {yTicks.map((t) => (
              <g key={`yt-${t}`}>
                <line x1={BBOX.x0 - 4} y1={toPageY(t)} x2={BBOX.x0} y2={toPageY(t)} stroke={V2_COLORS.paperInk} strokeWidth={1} />
                <text
                  x={BBOX.x0 - 8}
                  y={toPageY(t) + 3.5}
                  textAnchor="end"
                  fill={V2_COLORS.paperMuted}
                  fontFamily={V2_FONTS.MONO}
                  fontSize={10.5}
                >
                  {t}
                </text>
              </g>
            ))}

            {/* Axis Captions */}
            <text
              x={PLOT_CENTER_X}
              y={BBOX.y1 + 36}
              textAnchor="middle"
              fill={V2_COLORS.paperInk}
              fontFamily={V2_FONTS.SANS}
              fontSize={12}
              fontWeight={600}
            >
              平均最小内角 (°，越靠右越规则)
            </text>
            <text
              x={172}
              y={PLOT_CENTER_Y}
              textAnchor="middle"
              transform={`rotate(-90 172 ${PLOT_CENTER_Y})`}
              fill={V2_COLORS.paperInk}
              fontFamily={V2_FONTS.SANS}
              fontSize={12}
              fontWeight={600}
            >
              双向 Hausdorff RMS 误差 (×10⁻³)
            </text>

            {/* Dashed Connection Between Matched 10,796-tri Pair */}
            {linkDraw > 0.01 && (
              <path
                d={linkPath}
                fill="none"
                stroke="#0F766E"
                strokeWidth={1.8}
                strokeDasharray={linkDraw < 0.99 ? linkEvo.strokeDasharray : '5 4'}
                strokeDashoffset={linkDraw < 0.99 ? linkEvo.strokeDashoffset : 0}
              />
            )}

            {/* QEM Matched Pulse Ring */}
            {pulseActive && (
              <circle
                cx={xQ}
                cy={yQ}
                r={9 + pulsePhase * 19}
                fill="none"
                stroke="#0F766E"
                strokeWidth={1.6}
                opacity={(1 - pulsePhase) * 0.75}
              />
            )}

            {/* 6 Experimental Scatter Points Flying In with Stagger */}
            {fig6Data.points.map((pt, idx) => {
              const ptStart = 186 + idx * 7;
              const p = crispSpring(frame, ptStart);
              if (p <= 0.01) return null;

              const targetX = toPageX(pt.x);
              const targetY = toPageY(pt.y);
              const px = targetX;
              const py = targetY + (1 - p) * 28;
              const baseR = Math.max(4.8, Math.sqrt(pt.tris / 480));
              const isQem = pt.variant === 'helmet_qem_matched';
              const off = LABEL_OFFSETS[pt.variant] ?? { dx: 12, dy: 0, anchor: 'start' };

              return (
                <g key={pt.variant} opacity={p}>
                  <circle
                    cx={px}
                    cy={py}
                    r={baseR * (0.4 + 0.6 * p)}
                    fill={pt.color}
                    stroke={V2_COLORS.paperInk}
                    strokeWidth={isQem ? 1.8 : 1.1}
                  />
                  <text
                    x={px + off.dx}
                    y={py + off.dy}
                    textAnchor={off.anchor}
                    fill={isQem ? '#0F766E' : V2_COLORS.paperInk}
                    fontFamily={V2_FONTS.SANS}
                    fontSize={isQem ? 11.5 : 10}
                    fontWeight={isQem ? 700 : 500}
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}

            {/* 4.5x Lower Error Editorial Callout (clean open area left of dashed line) */}
            {frame >= 266 && (
              <g
                opacity={calloutT}
                transform={`translate(${366}, ${1048 + (1 - calloutT) * 10})`}
              >
                <text
                  x={0}
                  y={0}
                  textAnchor="end"
                  fill="#0F766E"
                  fontFamily={V2_FONTS.SERIF}
                  fontSize={16}
                  fontWeight={700}
                >
                  4.5× 更低误差
                </text>
                <text
                  x={0}
                  y={16}
                  textAnchor="end"
                  fill={V2_COLORS.paperMuted}
                  fontFamily={V2_FONTS.MONO}
                  fontSize={9.2}
                >
                  10,796 面对比
                </text>
              </g>
            )}
          </svg>

          {/* Editorial Stamp inside clean upper-right quadrant of plot */}
          <div style={{ position: 'absolute', top: 64, right: 34 }}>
            <Stamp text="报告 图 6" startFrame={290} color={V2_COLORS.warn} rotateDeg={-4} />
          </div>
        </div>
      )}

      {/* Subtle Paper Edge Gradient for Crisp Subtitle Legibility over PDF Text */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 150,
          background: `linear-gradient(to top, ${V2_COLORS.paper} 48%, rgba(246, 244, 239, 0.72) 76%, rgba(246, 244, 239, 0) 100%)`,
          pointerEvents: 'none',
          zIndex: 25,
        }}
      />

      {/* Subtitles */}
      <Subtitle cues={SUBS} theme="paper" />
    </AbsoluteFill>
  );
};
