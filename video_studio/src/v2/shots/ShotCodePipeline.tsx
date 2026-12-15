import React from 'react';
import { evolvePath } from '@remotion/paths';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { ChapterProgressBar } from '../components/ChapterProgressBar';
import { Hud } from '../components/Hud';
import { PixelGrid } from '../components/PixelGrid';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS, VIDEO_H, VIDEO_W } from '../design/tokens';
import { BAR, crispSpring, easeProgress, clamp01 } from '../lib/beat';

const STAGE_DUR = 4 * BAR; // 320 frames = 10.67 s per stage, total 960 frames (32.0 s)

const PALETTE = {
  ink: V2_COLORS.ink,
  muted: V2_COLORS.muted,
  teal: V2_COLORS.teal,
  coral: V2_COLORS.warn,
  gold: '#E8B84B',
  blue: '#8BA8F8',
  dim: 'rgba(236, 232, 223, 0.24)',
} as const;

const SUBS: SubtitleCue[] = [
  {
    start: 16,
    end: 308,
    text: '先在四维齐次空间沿近平面裁剪，守住 w > 0 的投影安全线。',
  },
  {
    start: 336,
    end: 628,
    text: '光栅化算出重心权重后，先乘 1/w 做双曲校正，消除远近透视扭曲。',
  },
  {
    start: 656,
    end: 948,
    text: '再通过切线空间矩阵扰动法线，让光线与半程向量共同决定每一处高光。',
  },
];

const edge2D = (a: [number, number], b: [number, number], px: number, py: number) =>
  (b[0] - a[0]) * (a[1] - py) - (a[1] - b[1]) * (px - a[0]);

export const ShotCodePipeline: React.FC = () => {
  const frame = useCurrentFrame(); // 0..959
  const stageIdx = frame < STAGE_DUR ? 0 : frame < 2 * STAGE_DUR ? 1 : 2;
  const local = frame - stageIdx * STAGE_DUR;

  const enter = crispSpring(local, 0);
  const fadeOut = interpolate(local, [STAGE_DUR - 12, STAGE_DUR], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const stageOpacity = Math.min(enter, fadeOut);

  const hudTitles = [
    { left: 'CODE ANATOMY 01 / 03 · 齐次近平面裁剪', right: 'renderer.cpp : L88' },
    { left: 'CODE ANATOMY 02 / 03 · 重心与 1/w 透视校正', right: 'renderer.cpp : L492–506' },
    { left: 'CODE ANATOMY 03 / 03 · TBN 与 Blinn-Phong 高光', right: 'renderer.cpp : L262, L326–330' },
  ];

  // =========================================================================
  // STAGE 01 MATH: Full-Canvas Frustum Near-Plane Blade (x = 640)
  // =========================================================================
  const eye: [number, number] = [160, 560];
  const bladeX = 640;
  const s1v0: [number, number] = [300, 560];
  const s1v1: [number, number] = [1120, 250];
  const s1v2: [number, number] = [1210, 790];

  const tA = (bladeX - s1v0[0]) / (s1v1[0] - s1v0[0]); // exact intersection at x = 640
  const tB = (bladeX - s1v0[0]) / (s1v2[0] - s1v0[0]);
  const va: [number, number] = [bladeX, s1v0[1] + (s1v1[1] - s1v0[1]) * tA];
  const vb: [number, number] = [bladeX, s1v0[1] + (s1v2[1] - s1v0[1]) * tB];

  const clipSweep = easeProgress(local, 45, 165);
  const severDrift = clipSweep * -22;
  const fanT = easeProgress(local, 155, 240);
  const fanDiagPath = `M ${va[0]} ${va[1]} L ${s1v2[0]} ${s1v2[1]}`;
  const fanDiagEvo = evolvePath(fanT, fanDiagPath);
  const code1Enter = crispSpring(local, 24);

  // =========================================================================
  // STAGE 02 MATH: Giant Perspective Triangle + 1/w Hyperbolic Weight Shift
  // =========================================================================
  const s2v0: [number, number] = [570, 175]; // far apex w0 = 4.2
  const s2v1: [number, number] = [200, 815]; // near left w1 = 1.1
  const s2v2: [number, number] = [940, 815]; // near right w2 = 1.1

  const glide = easeProgress(local, 20, 290);
  const pRaw0 = 0.48 - 0.14 * Math.sin(glide * Math.PI * 1.1);
  const pRaw1 = 0.25 + 0.24 * (0.5 - 0.5 * Math.cos(glide * Math.PI * 1.3));
  const pRaw2 = Math.max(0.11, 1 - pRaw0 - pRaw1);
  const pSum = pRaw0 + pRaw1 + pRaw2;
  const pPos: [number, number] = [
    (s2v0[0] * pRaw0 + s2v1[0] * pRaw1 + s2v2[0] * pRaw2) / pSum,
    (s2v0[1] * pRaw0 + s2v1[1] * pRaw1 + s2v2[1] * pRaw2) / pSum,
  ];
  const areaTotal = edge2D(s2v0, s2v1, s2v2[0], s2v2[1]);
  const b0 = clamp01(edge2D(s2v1, s2v2, pPos[0], pPos[1]) / areaTotal);
  const b1 = clamp01(edge2D(s2v2, s2v0, pPos[0], pPos[1]) / areaTotal);
  const b2 = clamp01(1 - b0 - b1);

  const invW0 = 1 / 4.2;
  const invW1 = 1 / 1.1;
  const invW2 = 1 / 1.1;
  const denomW = b0 * invW0 + b1 * invW1 + b2 * invW2;
  const w0 = (b0 * invW0) / denomW;
  const w1 = (b1 * invW1) / denomW;
  const w2 = 1 - w0 - w1;
  const code2Enter = crispSpring(local, 18);

  // =========================================================================
  // STAGE 03 MATH: Giant TBN Optical Hemisphere & Specular Lobe
  // =========================================================================
  const tbnOrigin: [number, number] = [590, 745];
  const domeR = 370;
  const vecLen = 315;
  const nx = 0.31 / Math.hypot(0.31, -0.95);
  const ny = -0.95 / Math.hypot(0.31, -0.95);
  const vx = -0.52;
  const vy = -0.854;
  const lightAngle = interpolate(local, [16, 290], [-0.25, 1.12], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const lx = Math.sin(lightAngle);
  const ly = -Math.cos(lightAngle);
  const hxRaw = lx + vx;
  const hyRaw = ly + vy;
  const hLen = Math.max(1e-5, Math.hypot(hxRaw, hyRaw));
  const hx = hxRaw / hLen;
  const hy = hyRaw / hLen;
  const nDotL = Math.max(0, nx * lx + ny * ly);
  const nDotH = Math.max(0, nx * hx + ny * hy);
  const specTerm = nDotL > 0 ? Math.pow(nDotH, 20) : 0;
  const code3Enter = crispSpring(local, 18);

  // Polar specular lobe polygon centered along perturbed normal N
  const lobePts: string[] = [];
  const nAngle = Math.atan2(ny, nx);
  for (let i = -40; i <= 40; i++) {
    const theta = (i / 40) * 0.92;
    const a = nAngle + theta;
    const r = 46 + 245 * specTerm * Math.pow(Math.cos(theta * 1.48), 6);
    const px = tbnOrigin[0] + Math.cos(a) * r;
    const py = tbnOrigin[1] + Math.sin(a) * r;
    lobePts.push(`${i === -40 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  const lobePath = `${lobePts.join(' ')} L ${tbnOrigin[0]} ${tbnOrigin[1]} Z`;

  return (
    <ShotShell dur={960} theme="dark" pushEnd={1.03} fadeInFrames={12} fadeOutFrames={10}>
      {/* ===================================================================== */}
      {/* STAGE 01: Full-Canvas Frustum Near-Plane Blade                        */}
      {/* ===================================================================== */}
      {stageIdx === 0 && (
        <div style={{ position: 'absolute', inset: 0, opacity: stageOpacity }}>
          <svg
            width={VIDEO_W}
            height={VIDEO_H}
            viewBox={`0 0 ${VIDEO_W} ${VIDEO_H}`}
            style={{ position: 'absolute', inset: 0 }}
          >
            <defs>
              <linearGradient id="bladeSheen" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={PALETTE.teal} stopOpacity="0" />
                <stop offset="50%" stopColor={PALETTE.teal} stopOpacity="0.18" />
                <stop offset="100%" stopColor={PALETTE.teal} stopOpacity="0" />
              </linearGradient>
              <linearGradient id="safeTriFill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={PALETTE.teal} stopOpacity="0.16" />
                <stop offset="100%" stopColor={PALETTE.blue} stopOpacity="0.06" />
              </linearGradient>
            </defs>

            {/* Long faint optical frustum rays */}
            <line x1={eye[0]} y1={eye[1]} x2={1760} y2={140} stroke="rgba(236,232,223,0.14)" strokeDasharray="6 8" strokeWidth={1.3} />
            <line x1={eye[0]} y1={eye[1]} x2={1760} y2={920} stroke="rgba(236,232,223,0.14)" strokeDasharray="6 8" strokeWidth={1.3} />

            {/* Camera Eye */}
            <circle cx={eye[0]} cy={eye[1]} r={11} fill="none" stroke={PALETTE.ink} strokeWidth={2} />
            <circle cx={eye[0]} cy={eye[1]} r={3.5} fill={PALETTE.teal} />
            <text x={eye[0] - 12} y={eye[1] + 34} fill={PALETTE.muted} fontFamily={V2_FONTS.MONO} fontSize={14} letterSpacing="0.08em">
              EYE
            </text>

            {/* Single Luminous Vertical Near-Plane Blade */}
            <rect x={bladeX - 18} y={135} width={36} height={770} fill="url(#bladeSheen)" />
            <line x1={bladeX} y1={135} x2={bladeX} y2={905} stroke={PALETTE.teal} strokeWidth={2.2} opacity={0.85} />
            <text x={bladeX + 16} y={156} fill={PALETTE.teal} fontFamily={V2_FONTS.MONO} fontSize={15} fontWeight={700} letterSpacing="0.06em">
              c.z + c.w = 0
            </text>

            {/* Severed Behind-Plane Coral Tip */}
            <g transform={`translate(${severDrift}, 0)`} opacity={1 - 0.72 * clipSweep}>
              <polygon
                points={`${s1v0[0]},${s1v0[1]} ${va[0]},${va[1]} ${vb[0]},${vb[1]}`}
                fill="rgba(224, 112, 92, 0.14)"
                stroke={PALETTE.coral}
                strokeWidth={2}
                strokeDasharray="7 6"
              />
              <circle cx={s1v0[0]} cy={s1v0[1]} r={8} fill={PALETTE.coral} />
              <circle cx={s1v0[0]} cy={s1v0[1]} r={18} fill="none" stroke={PALETTE.coral} strokeDasharray="3 4" opacity={0.7} />
              <text x={s1v0[0] - 28} y={s1v0[1] - 28} fill={PALETTE.coral} fontFamily={V2_FONTS.MONO} fontSize={16} fontWeight={700}>
                v₀  w &lt; 0
              </text>
            </g>

            {/* Surviving Clipped Quad */}
            <polygon
              points={`${va[0]},${va[1]} ${s1v1[0]},${s1v1[1]} ${s1v2[0]},${s1v2[1]} ${vb[0]},${vb[1]}`}
              fill="url(#safeTriFill)"
              stroke={PALETTE.ink}
              strokeWidth={2.2}
            />

            {/* Fan Diagonal Split */}
            {fanT > 0.01 && (
              <path
                d={fanDiagPath}
                fill="none"
                stroke={PALETTE.teal}
                strokeWidth={2}
                strokeDasharray={fanDiagEvo.strokeDasharray}
                strokeDashoffset={fanDiagEvo.strokeDashoffset}
              />
            )}

            {fanT > 0.4 && (
              <g opacity={interpolate(fanT, [0.4, 0.9], [0, 0.9], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}>
                <text x={930} y={445} fill={PALETTE.teal} fontFamily={V2_FONTS.SERIF} fontSize={28} fontStyle="italic">
                  Δ₁
                </text>
                <text x={820} y={625} fill={PALETTE.blue} fontFamily={V2_FONTS.SERIF} fontSize={28} fontStyle="italic">
                  Δ₂
                </text>
              </g>
            )}

            {/* Surviving Vertices & Golden Intersections */}
            <circle cx={s1v1[0]} cy={s1v1[1]} r={7.5} fill={PALETTE.ink} />
            <text x={s1v1[0] + 16} y={s1v1[1] - 6} fill={PALETTE.ink} fontFamily={V2_FONTS.MONO} fontSize={17} fontWeight={600}>
              v₁
            </text>
            <circle cx={s1v2[0]} cy={s1v2[1]} r={7.5} fill={PALETTE.ink} />
            <text x={s1v2[0] + 16} y={s1v2[1] + 10} fill={PALETTE.ink} fontFamily={V2_FONTS.MONO} fontSize={17} fontWeight={600}>
              v₂
            </text>

            {clipSweep > 0.12 && (
              <g opacity={interpolate(clipSweep, [0.12, 0.5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}>
                <circle cx={va[0]} cy={va[1]} r={15} fill="none" stroke={PALETTE.gold} strokeWidth={1.6} />
                <circle cx={va[0]} cy={va[1]} r={6} fill={PALETTE.gold} />
                <text x={va[0] + 22} y={va[1] - 18} fill={PALETTE.gold} fontFamily={V2_FONTS.MONO} fontSize={15} fontWeight={700}>
                  v'ₐ
                </text>

                <circle cx={vb[0]} cy={vb[1]} r={15} fill="none" stroke={PALETTE.gold} strokeWidth={1.6} />
                <circle cx={vb[0]} cy={vb[1]} r={6} fill={PALETTE.gold} />
                <text x={vb[0] + 22} y={vb[1] + 28} fill={PALETTE.gold} fontFamily={V2_FONTS.MONO} fontSize={15} fontWeight={700}>
                  v'ᵦ
                </text>
              </g>
            )}
          </svg>

          {/* Borderless Floating C++ Code in Open Top-Right Void */}
          <div
            style={{
              position: 'absolute',
              left: 1290,
              top: 175,
              borderLeft: `2px solid ${PALETTE.teal}`,
              paddingLeft: 24,
              opacity: code1Enter,
              transform: `translateY(${(1 - code1Enter) * 14}px)`,
            }}
          >
            <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 13, color: PALETTE.muted, marginBottom: 10 }}>
              // renderer.cpp · L88
            </div>
            <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 21, lineHeight: 1.72, color: 'rgba(236,232,223,0.62)', whiteSpace: 'nowrap' }}>
              <div><span style={{ color: PALETTE.ink }}>poly = </span><span style={{ color: PALETTE.teal }}>clipPolygonPlane</span><span style={{ color: PALETTE.ink }}>(poly, [](Vec4 c) {'{'}</span></div>
              <div style={{ paddingLeft: 26, color: PALETTE.gold, fontWeight: 600 }}>return c.z + c.w;  <span style={{ color: PALETTE.muted, fontWeight: 400 }}>// z_ndc &gt;= -1</span></div>
              <div><span style={{ color: PALETTE.ink }}>{'}'});</span></div>
            </div>
            <div style={{ marginTop: 22, fontFamily: V2_FONTS.MONO, fontSize: 14, color: PALETTE.muted, letterSpacing: '0.04em' }}>
              3 verts → 4 verts · fanCount = 2
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STAGE 02: Giant Perspective Triangle + 1/w Hyperbolic Weight Shift    */}
      {/* ===================================================================== */}
      {stageIdx === 1 && (
        <div style={{ position: 'absolute', inset: 0, opacity: stageOpacity }}>
          <PixelGrid cellSize={60} lineColor="rgba(236, 232, 223, 0.08)" opacity={0.65} />

          <svg
            width={VIDEO_W}
            height={VIDEO_H}
            viewBox={`0 0 ${VIDEO_W} ${VIDEO_H}`}
            style={{ position: 'absolute', inset: 0 }}
          >
            {/* Three Barycentric Sub-Triangles */}
            <polygon points={`${pPos[0]},${pPos[1]} ${s2v1[0]},${s2v1[1]} ${s2v2[0]},${s2v2[1]}`} fill="rgba(224, 112, 92, 0.14)" stroke="rgba(224, 112, 92, 0.30)" strokeWidth={1.2} />
            <polygon points={`${pPos[0]},${pPos[1]} ${s2v2[0]},${s2v2[1]} ${s2v0[0]},${s2v0[1]}`} fill="rgba(95, 212, 180, 0.14)" stroke="rgba(95, 212, 180, 0.30)" strokeWidth={1.2} />
            <polygon points={`${pPos[0]},${pPos[1]} ${s2v0[0]},${s2v0[1]} ${s2v1[0]},${s2v1[1]}`} fill="rgba(139, 168, 248, 0.14)" stroke="rgba(139, 168, 248, 0.30)" strokeWidth={1.2} />

            {/* Subtle perspective rays */}
            {[0.25, 0.5, 0.75].map((u) => (
              <line
                key={u}
                x1={s2v0[0]}
                y1={s2v0[1]}
                x2={s2v1[0] + (s2v2[0] - s2v1[0]) * u}
                y2={s2v1[1]}
                stroke="rgba(236,232,223,0.12)"
                strokeDasharray="5 6"
                strokeWidth={1.2}
              />
            ))}

            {/* Triangle Outline */}
            <polygon
              points={`${s2v0[0]},${s2v0[1]} ${s2v1[0]},${s2v1[1]} ${s2v2[0]},${s2v2[1]}`}
              fill="none"
              stroke={PALETTE.ink}
              strokeWidth={2.4}
            />

            {/* Vertices */}
            <circle cx={s2v0[0]} cy={s2v0[1]} r={8} fill={PALETTE.coral} />
            <text x={s2v0[0]} y={s2v0[1] - 22} textAnchor="middle" fill={PALETTE.ink} fontFamily={V2_FONTS.MONO} fontSize={16} fontWeight={600}>
              v₀   w = 4.2
            </text>

            <circle cx={s2v1[0]} cy={s2v1[1]} r={8} fill={PALETTE.teal} />
            <text x={s2v1[0]} y={s2v1[1] + 34} textAnchor="middle" fill={PALETTE.ink} fontFamily={V2_FONTS.MONO} fontSize={16} fontWeight={600}>
              v₁   w = 1.1
            </text>

            <circle cx={s2v2[0]} cy={s2v2[1]} r={8} fill={PALETTE.blue} />
            <text x={s2v2[0]} y={s2v2[1] + 34} textAnchor="middle" fill={PALETTE.ink} fontFamily={V2_FONTS.MONO} fontSize={16} fontWeight={600}>
              v₂   w = 1.1
            </text>

            {/* Minimal Sub-Triangle Weight Labels safely clear of P */}
            <text x={570} y={762} textAnchor="middle" fill={PALETTE.coral} fontFamily={V2_FONTS.MONO} fontSize={18} fontWeight={700}>
              b₀ = {b0.toFixed(2)}
            </text>
            <text x={800} y={485} textAnchor="start" fill={PALETTE.teal} fontFamily={V2_FONTS.MONO} fontSize={18} fontWeight={700}>
              b₁ = {b1.toFixed(2)}
            </text>
            <text x={340} y={485} textAnchor="end" fill={PALETTE.blue} fontFamily={V2_FONTS.MONO} fontSize={18} fontWeight={700}>
              b₂ = {b2.toFixed(2)}
            </text>

            {/* Gliding Sample Reticle P (no pill box!) */}
            <circle cx={pPos[0]} cy={pPos[1]} r={20} fill="none" stroke={PALETTE.gold} strokeWidth={1.6} opacity={0.75} />
            <circle cx={pPos[0]} cy={pPos[1]} r={6.5} fill={PALETTE.gold} />
            <text x={pPos[0] + 24} y={pPos[1] - 18} fill={PALETTE.gold} fontFamily={V2_FONTS.SERIF} fontStyle="italic" fontSize={26} fontWeight={700}>
              P
            </text>
          </svg>

          {/* Right-Side Borderless Column: 4-Line Code + Dual Weight Shift Bars */}
          <div
            style={{
              position: 'absolute',
              left: 1120,
              top: 235,
              width: 730,
              opacity: code2Enter,
              transform: `translateY(${(1 - code2Enter) * 14}px)`,
            }}
          >
            {/* Floating Code Block (no card box) */}
            <div style={{ borderLeft: `2px solid ${PALETTE.teal}`, paddingLeft: 24 }}>
              <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 13, color: PALETTE.muted, marginBottom: 10 }}>
                // renderer.cpp · L492–506
              </div>
              <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 20.5, lineHeight: 1.72, whiteSpace: 'nowrap' }}>
                <div style={{ color: 'rgba(236,232,223,0.62)' }}>denom = b0*invW0 + b1*invW1 + b2*invW2;</div>
                <div style={{ color: PALETTE.teal, fontWeight: 700 }}>w0 = b0 * invW0 / denom;</div>
                <div style={{ color: 'rgba(236,232,223,0.78)' }}>uv = uv0*w0 + uv1*w1 + uv2*w2;</div>
              </div>
            </div>

            {/* Dual Comparison Bars (72px open breath below code) */}
            <div style={{ marginTop: 72, width: 620 }}>
              {/* Affine b bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <span style={{ fontFamily: V2_FONTS.SANS, fontSize: 16, color: PALETTE.muted }}>
                  屏幕线性重心  b
                </span>
                <span style={{ fontFamily: V2_FONTS.MONO, fontSize: 16, color: PALETTE.muted, fontVariantNumeric: 'tabular-nums' }}>
                  ({b0.toFixed(2)}, {b1.toFixed(2)}, {b2.toFixed(2)})
                </span>
              </div>
              <div style={{ display: 'flex', width: 620, height: 10, borderRadius: 5, overflow: 'hidden', opacity: 0.72 }}>
                <div style={{ width: `${b0 * 100}%`, backgroundColor: PALETTE.coral }} />
                <div style={{ width: `${b1 * 100}%`, backgroundColor: PALETTE.teal }} />
                <div style={{ width: `${b2 * 100}%`, backgroundColor: PALETTE.blue }} />
              </div>

              {/* Hyperbolic 1/w bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 34, marginBottom: 10 }}>
                <span style={{ fontFamily: V2_FONTS.SANS, fontSize: 16, fontWeight: 600, color: PALETTE.ink }}>
                  1/w 透视校正  w
                </span>
                <span style={{ fontFamily: V2_FONTS.MONO, fontSize: 16, fontWeight: 700, color: PALETTE.teal, fontVariantNumeric: 'tabular-nums' }}>
                  ({w0.toFixed(2)}, {w1.toFixed(2)}, {w2.toFixed(2)})
                </span>
              </div>
              <div style={{ display: 'flex', width: 620, height: 10, borderRadius: 5, overflow: 'hidden' }}>
                <div style={{ width: `${w0 * 100}%`, backgroundColor: PALETTE.coral }} />
                <div style={{ width: `${w1 * 100}%`, backgroundColor: PALETTE.teal }} />
                <div style={{ width: `${w2 * 100}%`, backgroundColor: PALETTE.blue }} />
              </div>

              {/* Whisper Editorial Formula & Far-Vertex Weight Shift */}
              <div style={{ marginTop: 42, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontFamily: V2_FONTS.SERIF, fontStyle: 'italic', fontSize: 25, color: PALETTE.ink }}>
                  λᵢ = (bᵢ / wᵢ) / Σ(bₖ / wₖ)
                </span>
                <span style={{ fontFamily: V2_FONTS.MONO, fontSize: 15, color: PALETTE.coral, fontVariantNumeric: 'tabular-nums' }}>
                  远点权重 {b0.toFixed(2)} → <span style={{ color: PALETTE.teal, fontWeight: 700 }}>{w0.toFixed(2)}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STAGE 03: Giant TBN Optical Hemisphere & Specular Lobe                */}
      {/* ===================================================================== */}
      {stageIdx === 2 && (
        <div style={{ position: 'absolute', inset: 0, opacity: stageOpacity }}>
          <svg
            width={VIDEO_W}
            height={VIDEO_H}
            viewBox={`0 0 ${VIDEO_W} ${VIDEO_H}`}
            style={{ position: 'absolute', inset: 0 }}
          >
            <defs>
              <radialGradient id="specGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={PALETTE.gold} stopOpacity={0.10 + 0.34 * specTerm} />
                <stop offset="100%" stopColor={PALETTE.gold} stopOpacity="0" />
              </radialGradient>
              <marker id="arrTeal" markerWidth="10" markerHeight="10" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 9 3.5, 0 7" fill={PALETTE.teal} />
              </marker>
              <marker id="arrInk" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill={PALETTE.ink} />
              </marker>
              <marker id="arrCyan" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#A5F3FC" />
              </marker>
              <marker id="arrGold" markerWidth="10" markerHeight="10" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 9 3.5, 0 7" fill={PALETTE.gold} />
              </marker>
              <marker id="arrBlue" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 7 3, 0 6" fill={PALETTE.blue} />
              </marker>
            </defs>

            {/* Ambient Specular Bloom at Contact Origin */}
            <circle cx={tbnOrigin[0]} cy={tbnOrigin[1] - 40} r={280} fill="url(#specGlow)" />

            {/* Hemisphere Dome Arc */}
            <path
              d={`M ${tbnOrigin[0] - domeR} ${tbnOrigin[1]} A ${domeR} ${domeR} 0 0 1 ${tbnOrigin[0] + domeR} ${tbnOrigin[1]}`}
              fill="rgba(236, 232, 223, 0.02)"
              stroke="rgba(236, 232, 223, 0.18)"
              strokeDasharray="6 6"
              strokeWidth={1.4}
            />

            {/* Tangent Plane Ellipse */}
            <ellipse
              cx={tbnOrigin[0]}
              cy={tbnOrigin[1]}
              rx={domeR + 20}
              ry={68}
              fill="rgba(139, 168, 248, 0.05)"
              stroke="rgba(139, 168, 248, 0.34)"
              strokeWidth={1.5}
            />

            {/* Tangent Basis T & B */}
            <line
              x1={tbnOrigin[0]}
              y1={tbnOrigin[1]}
              x2={tbnOrigin[0] + 240}
              y2={tbnOrigin[1] + 20}
              stroke={PALETTE.blue}
              strokeWidth={2}
              markerEnd="url(#arrBlue)"
            />
            <text x={tbnOrigin[0] + 256} y={tbnOrigin[1] + 26} fill={PALETTE.blue} fontFamily={V2_FONTS.MONO} fontSize={18} fontWeight={700}>
              T
            </text>

            <line
              x1={tbnOrigin[0]}
              y1={tbnOrigin[1]}
              x2={tbnOrigin[0] - 180}
              y2={tbnOrigin[1] + 34}
              stroke={PALETTE.blue}
              strokeWidth={2}
              markerEnd="url(#arrBlue)"
            />
            <text x={tbnOrigin[0] - 208} y={tbnOrigin[1] + 40} fill={PALETTE.blue} fontFamily={V2_FONTS.MONO} fontSize={18} fontWeight={700}>
              B
            </text>

            {/* Specular Blinn-Phong Lobe */}
            <path d={lobePath} fill="rgba(232, 184, 75, 0.18)" stroke={PALETTE.gold} strokeWidth={1.5} />

            {/* Unperturbed Geometric Normal N0 */}
            <line
              x1={tbnOrigin[0]}
              y1={tbnOrigin[1]}
              x2={tbnOrigin[0]}
              y2={tbnOrigin[1] - 285}
              stroke="rgba(236, 232, 223, 0.34)"
              strokeDasharray="6 5"
              strokeWidth={1.8}
            />
            <text x={tbnOrigin[0] - 28} y={tbnOrigin[1] - 294} fill={PALETTE.muted} fontFamily={V2_FONTS.MONO} fontSize={16}>
              N₀
            </text>

            {/* Perturbed World Normal N */}
            <line
              x1={tbnOrigin[0]}
              y1={tbnOrigin[1]}
              x2={tbnOrigin[0] + nx * vecLen}
              y2={tbnOrigin[1] + ny * vecLen}
              stroke={PALETTE.teal}
              strokeWidth={3.5}
              markerEnd="url(#arrTeal)"
            />
            <text
              x={tbnOrigin[0] + nx * (vecLen + 26)}
              y={tbnOrigin[1] + ny * (vecLen + 26)}
              fill={PALETTE.teal}
              fontFamily={V2_FONTS.MONO}
              fontSize={22}
              fontWeight={700}
            >
              N
            </text>

            {/* View Vector V */}
            <line
              x1={tbnOrigin[0]}
              y1={tbnOrigin[1]}
              x2={tbnOrigin[0] + vx * (vecLen - 10)}
              y2={tbnOrigin[1] + vy * (vecLen - 10)}
              stroke={PALETTE.ink}
              strokeWidth={2.5}
              markerEnd="url(#arrInk)"
            />
            <text
              x={tbnOrigin[0] + vx * (vecLen + 14) - 22}
              y={tbnOrigin[1] + vy * (vecLen + 14)}
              fill={PALETTE.ink}
              fontFamily={V2_FONTS.MONO}
              fontSize={20}
              fontWeight={700}
            >
              V
            </text>

            {/* Halfway Vector H */}
            <line
              x1={tbnOrigin[0]}
              y1={tbnOrigin[1]}
              x2={tbnOrigin[0] + hx * (vecLen + 18)}
              y2={tbnOrigin[1] + hy * (vecLen + 18)}
              stroke="#A5F3FC"
              strokeWidth={2.8}
              markerEnd="url(#arrCyan)"
            />
            <text
              x={tbnOrigin[0] + hx * (vecLen + 38) - 10}
              y={tbnOrigin[1] + hy * (vecLen + 38)}
              fill="#A5F3FC"
              fontFamily={V2_FONTS.MONO}
              fontSize={20}
              fontWeight={700}
            >
              H
            </text>

            {/* Orbiting Light Vector L */}
            <line
              x1={tbnOrigin[0]}
              y1={tbnOrigin[1]}
              x2={tbnOrigin[0] + lx * vecLen}
              y2={tbnOrigin[1] + ly * vecLen}
              stroke={PALETTE.gold}
              strokeWidth={3}
              markerEnd="url(#arrGold)"
            />
            <circle
              cx={tbnOrigin[0] + lx * (vecLen + 10)}
              cy={tbnOrigin[1] + ly * (vecLen + 10)}
              r={10}
              fill={PALETTE.gold}
            />
            <text
              x={tbnOrigin[0] + lx * (vecLen + 38)}
              y={tbnOrigin[1] + ly * (vecLen + 38)}
              fill={PALETTE.gold}
              fontFamily={V2_FONTS.MONO}
              fontSize={21}
              fontWeight={700}
            >
              L
            </text>

            <circle cx={tbnOrigin[0]} cy={tbnOrigin[1]} r={6} fill={PALETTE.ink} />
          </svg>

          {/* Right-Side Borderless Column: 4-Line Code + Sculptural Specular Figure */}
          <div
            style={{
              position: 'absolute',
              left: 1120,
              top: 225,
              width: 730,
              opacity: code3Enter,
              transform: `translateY(${(1 - code3Enter) * 14}px)`,
            }}
          >
            <div style={{ borderLeft: `2px solid ${PALETTE.gold}`, paddingLeft: 24 }}>
              <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 13, color: PALETTE.muted, marginBottom: 10 }}>
                // renderer.cpp · L262, L326–330
              </div>
              <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 20, lineHeight: 1.72, whiteSpace: 'nowrap' }}>
                <div style={{ color: 'rgba(236,232,223,0.72)' }}>N = (T*tx + B*ty + N0*tz).normalized();</div>
                <div style={{ color: 'rgba(236,232,223,0.72)' }}>H = (L + V).normalized();</div>
                <div style={{ color: PALETTE.gold, fontWeight: 700 }}>spec = pow(max(0.0f, dot(N, H)), s);</div>
              </div>
            </div>

            {/* Giant Sculptural Live Specular Metric (No Box!) */}
            <div style={{ marginTop: 76 }}>
              <div
                style={{
                  fontFamily: V2_FONTS.MONO,
                  fontSize: 13,
                  letterSpacing: '0.14em',
                  color: PALETTE.muted,
                }}
              >
                SPECULAR INTENSITY · (N · H)ˢ
              </div>
              <div
                style={{
                  marginTop: 8,
                  fontFamily: V2_FONTS.SERIF,
                  fontSize: 88,
                  lineHeight: 1.0,
                  fontWeight: 700,
                  color: PALETTE.gold,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {specTerm.toFixed(2)}
              </div>
              <div
                style={{
                  marginTop: 22,
                  display: 'flex',
                  gap: 36,
                  fontFamily: V2_FONTS.MONO,
                  fontSize: 16,
                  color: PALETTE.muted,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>
                  N · L <span style={{ color: PALETTE.ink, fontWeight: 700, marginLeft: 8 }}>{nDotL.toFixed(2)}</span>
                </span>
                <span>
                  N · H <span style={{ color: PALETTE.teal, fontWeight: 700, marginLeft: 8 }}>{nDotH.toFixed(2)}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <Hud levelText={hudTitles[stageIdx].left} cpuMsText={hudTitles[stageIdx].right} delay={4} />
      <Subtitle cues={SUBS} theme="dark" bottom={44} />
    </ShotShell>
  );
};

export const ShotCodePipelinePreview: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: V2_COLORS.void }}>
      <ShotCodePipeline />
      <ChapterProgressBar frameOverride={3520 + frame} theme="dark" />
    </AbsoluteFill>
  );
};
