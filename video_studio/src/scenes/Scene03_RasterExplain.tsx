import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { EditorialStage, SubtitleCue } from '../components/EditorialChrome';
import { COLORS, FONTS, SCENE_RANGES } from '../design/tokens';

const SUBS: SubtitleCue[] = [
  { start: 6, end: 120, text: '先通过 MVP 变换与右手 NDC 深度映射将三角面投影到像素网格，并构建紧密屏幕包围盒。' },
  { start: 120, end: 245, text: '对包围盒内像素中心执行边缘函数判定，并用透视校正重心权重精确恢复深度与贴图坐标。' },
  { start: 245, end: 354, text: '最后在 N·L > 0 的可见受光区域完成 TBN 切线空间法线扰动与 Blinn-Phong 材质着色。' },
];

// Integer pixel grid dimensions: 12 cols x 9 rows
const COLS = 12;
const ROWS = 9;
const CELL = 52;
const OX = 68;
const OY = 56;

// Projected triangle vertices in grid coordinates
const V0 = { x: 2.3, y: 7.4, label: 'v₀', w: 2.4 };
const V1 = { x: 10.2, y: 6.1, label: 'v₁', w: 4.1 };
const V2 = { x: 5.8, y: 1.4, label: 'v₂', w: 3.1 };

function edgeFn(ax: number, ay: number, bx: number, by: number, px: number, py: number) {
  return (px - ax) * (by - ay) - (py - ay) * (bx - ax);
}

const TOTAL_AREA = edgeFn(V0.x, V0.y, V1.x, V1.y, V2.x, V2.y);

// Precompute pixels inside bounding box [2..10] x [1..7]
const BBOX_X0 = 2;
const BBOX_X1 = 10;
const BBOX_Y0 = 1;
const BBOX_Y1 = 7;

interface PixelSample {
  gx: number;
  gy: number;
  inside: boolean;
  alpha: number;
  beta: number;
  gamma: number;
}

const PIXELS: PixelSample[] = [];
for (let gy = BBOX_Y0; gy <= BBOX_Y1; gy++) {
  for (let gx = BBOX_X0; gx <= BBOX_X1; gx++) {
    const px = gx + 0.5;
    const py = gy + 0.5;
    const w0 = edgeFn(V1.x, V1.y, V2.x, V2.y, px, py);
    const w1 = edgeFn(V2.x, V2.y, V0.x, V0.y, px, py);
    const w2 = edgeFn(V0.x, V0.y, V1.x, V1.y, px, py);
    // Note screen Y increases downwards so CCW in world corresponds to negative or same-sign area
    const inside = (w0 <= 0 && w1 <= 0 && w2 <= 0) || (w0 >= 0 && w1 >= 0 && w2 >= 0);
    PIXELS.push({
      gx,
      gy,
      inside,
      alpha: w0 / TOTAL_AREA,
      beta: w1 / TOTAL_AREA,
      gamma: w2 / TOTAL_AREA,
    });
  }
}

export const Scene03_RasterExplain: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const triReveal = interpolate(frame, [10, 48], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const bboxReveal = interpolate(frame, [48, 86], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const scanCount = Math.floor(
    interpolate(frame, [95, 225], [0, PIXELS.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  );
  const baryReveal = interpolate(frame, [215, 275], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const gxToPx = (gx: number) => OX + gx * CELL;
  const gyToPy = (gy: number) => OY + gy * CELL;

  const activeSample = scanCount > 0 && scanCount < PIXELS.length ? PIXELS[scanCount - 1] : null;

  const eqSpr1 = spring({ frame: frame - 18, fps, config: { damping: 20 } });
  const eqSpr2 = spring({ frame: frame - 90, fps, config: { damping: 20 } });
  const eqSpr3 = spring({ frame: frame - 185, fps, config: { damping: 20 } });

  return (
    <EditorialStage theme="paper" chapter={SCENE_RANGES.s03.act} subtitles={SUBS}>
      <div
        style={{
          position: 'absolute',
          top: 96,
          left: 88,
          right: 88,
          bottom: 112,
          display: 'grid',
          gridTemplateColumns: '1.04fr 0.96fr',
          gap: 54,
          alignItems: 'center',
        }}
      >
        {/* Left: 3Blue1Brown-style Interactive Pixel Grid Proof */}
        <div
          style={{
            backgroundColor: COLORS.PAPER_ALT,
            border: `1.5px solid ${COLORS.RULE}`,
            borderRadius: 6,
            padding: '20px 22px 16px',
            boxShadow: '0 14px 36px rgba(17, 24, 39, 0.06)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontFamily: FONTS.SERIF, fontSize: 24, fontWeight: 700, color: COLORS.INK }}>
              屏幕空间三角形光栅化推演
            </span>
            <span style={{ fontFamily: FONTS.MONO, fontSize: 13.5, color: COLORS.BLUE }}>
              {frame < 95 ? 'STEP 1 · 包围盒裁剪' : frame < 225 ? 'STEP 2 · 像素中心边缘检测' : 'STEP 3 · 透视重心着色'}
            </span>
          </div>

          <svg width="760" height="568" viewBox="0 0 760 568" style={{ display: 'block' }}>
            {/* Pixel grid */}
            {Array.from({ length: COLS + 1 }, (_, i) => (
              <line
                key={`v-${i}`}
                x1={OX + i * CELL}
                y1={OY}
                x2={OX + i * CELL}
                y2={OY + ROWS * CELL}
                stroke={COLORS.RULE_FAINT}
                strokeWidth="1"
              />
            ))}
            {Array.from({ length: ROWS + 1 }, (_, j) => (
              <line
                key={`h-${j}`}
                x1={OX}
                y1={OY + j * CELL}
                x2={OX + COLS * CELL}
                y2={OY + j * CELL}
                stroke={COLORS.RULE_FAINT}
                strokeWidth="1"
              />
            ))}

            {/* Rasterized pixel cells */}
            {PIXELS.slice(0, scanCount).map((p) => {
              if (!p.inside) {
                return (
                  <g key={`p-${p.gx}-${p.gy}`}>
                    <rect
                      x={gxToPx(p.gx) + 2}
                      y={gyToPy(p.gy) + 2}
                      width={CELL - 4}
                      height={CELL - 4}
                      fill="rgba(194, 65, 12, 0.05)"
                      rx="2"
                    />
                    <circle cx={gxToPx(p.gx + 0.5)} cy={gyToPy(p.gy + 0.5)} r="2.2" fill={COLORS.MUTED} opacity="0.45" />
                  </g>
                );
              }
              // Barycentric RGB blend when baryReveal grows
              const rCol = Math.round(36 + p.alpha * 180 * baryReveal);
              const gCol = Math.round(72 + p.beta * 145 * baryReveal);
              const bCol = Math.round(137 + p.gamma * 95 * baryReveal);
              const fill = baryReveal > 0.05 ? `rgba(${rCol}, ${gCol}, ${bCol}, ${0.26 + 0.54 * baryReveal})` : 'rgba(36, 72, 137, 0.24)';
              return (
                <g key={`p-${p.gx}-${p.gy}`}>
                  <rect
                    x={gxToPx(p.gx) + 1.5}
                    y={gyToPy(p.gy) + 1.5}
                    width={CELL - 3}
                    height={CELL - 3}
                    fill={fill}
                    stroke={COLORS.BLUE}
                    strokeOpacity="0.45"
                    strokeWidth="1"
                    rx="2"
                  />
                  <circle cx={gxToPx(p.gx + 0.5)} cy={gyToPy(p.gy + 0.5)} r="2.8" fill={COLORS.BLUE} />
                </g>
              );
            })}

            {/* Current scanning pixel cursor */}
            {activeSample && (
              <rect
                x={gxToPx(activeSample.gx)}
                y={gyToPy(activeSample.gy)}
                width={CELL}
                height={CELL}
                fill="none"
                stroke={activeSample.inside ? COLORS.TEAL : COLORS.CORAL}
                strokeWidth="2.6"
              />
            )}

            {/* Screen-space AABB dashed box */}
            {bboxReveal > 0 && (
              <rect
                x={gxToPx(BBOX_X0)}
                y={gyToPy(BBOX_Y0)}
                width={(BBOX_X1 - BBOX_X0 + 1) * CELL}
                height={(BBOX_Y1 - BBOX_Y0 + 1) * CELL}
                fill="none"
                stroke={COLORS.CORAL}
                strokeWidth="2"
                strokeDasharray="7,5"
                opacity={bboxReveal}
              />
            )}

            {/* Triangle outline */}
            <polygon
              points={`${gxToPx(V0.x)},${gyToPy(V0.y)} ${gxToPx(V1.x)},${gyToPy(V1.y)} ${gxToPx(V2.x)},${gyToPy(V2.y)}`}
              fill="none"
              stroke={COLORS.INK}
              strokeWidth="2.6"
              strokeLinejoin="round"
              opacity={triReveal}
            />

            {/* Vertices */}
            {[V0, V1, V2].map((v, idx) => {
              const vCols = [COLORS.CORAL, COLORS.TEAL, COLORS.BLUE];
              return (
                <g key={v.label} opacity={triReveal}>
                  <circle cx={gxToPx(v.x)} cy={gyToPy(v.y)} r="6.5" fill={vCols[idx]} stroke="#FFFFFF" strokeWidth="2" />
                  <text
                    x={gxToPx(v.x) + (idx === 0 ? -24 : idx === 1 ? 14 : 12)}
                    y={gyToPy(v.y) + (idx === 2 ? -10 : 18)}
                    fill={COLORS.INK}
                    fontFamily={FONTS.MONO}
                    fontSize="16"
                    fontWeight="700"
                  >
                    {v.label} (w={v.w})
                  </text>
                </g>
              );
            })}

            {/* Axis caption */}
            <text x={OX} y={OY + ROWS * CELL + 28} fill={COLORS.GRAY} fontFamily={FONTS.MONO} fontSize="13.5">
              AABB = [x_min, x_max] × [y_min, y_max] · 样本中心 (x + 0.5, y + 0.5)
            </text>
          </svg>
        </div>

        {/* Right: Exact Mathematical Formulations from Technical Report */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <h2 style={{ margin: 0, fontFamily: FONTS.SERIF, fontSize: 38, color: COLORS.INK }}>
            核心数值方程与防错约束
          </h2>

          {/* Eq 1 */}
          <div
            style={{
              backgroundColor: COLORS.PAPER_ALT,
              border: `1.5px solid ${COLORS.RULE}`,
              borderRadius: 6,
              padding: '20px 24px',
              opacity: eqSpr1,
              transform: `translateX(${(1 - eqSpr1) * 20}px)`,
            }}
          >
            <div style={{ fontFamily: FONTS.MONO, fontSize: 13.5, color: COLORS.BLUE, fontWeight: 700, marginBottom: 8 }}>
              EQ (1) · 右手系透视投影与近平面保护
            </div>
            <div style={{ fontFamily: FONTS.SERIF, fontSize: 23, color: COLORS.INK, letterSpacing: '0.01em' }}>
              z<sub>ndc</sub> = [(f + n) z<sub>e</sub> + 2fn] / [(f − n) z<sub>e</sub>], &nbsp; w<sub>c</sub> = −z<sub>e</sub>
            </div>
            <div style={{ marginTop: 8, fontSize: 15.5, color: COLORS.GRAY, lineHeight: 1.5 }}>
              齐次空间先截断 w ≥ 10⁻⁴ 再按 z + w ≥ 0 逐边裁剪，彻底杜绝近平面反转拉丝与除零溢出。
            </div>
          </div>

          {/* Eq 2 */}
          <div
            style={{
              backgroundColor: COLORS.PAPER_ALT,
              border: `1.5px solid ${COLORS.RULE}`,
              borderRadius: 6,
              padding: '20px 24px',
              opacity: eqSpr2,
              transform: `translateX(${(1 - eqSpr2) * 20}px)`,
            }}
          >
            <div style={{ fontFamily: FONTS.MONO, fontSize: 13.5, color: COLORS.TEAL, fontWeight: 700, marginBottom: 8 }}>
              EQ (3) · 1/w 双曲透视校正插值
            </div>
            <div style={{ fontFamily: FONTS.SERIF, fontSize: 23, color: COLORS.INK }}>
              A(x, y) = [ Σ λ<sub>i</sub> (A<sub>i</sub> / w<sub>i</sub>) ] / [ Σ (λ<sub>i</sub> / w<sub>i</sub>) ]
            </div>
            <div style={{ marginTop: 8, fontSize: 15.5, color: COLORS.GRAY, lineHeight: 1.5 }}>
              在屏幕仿射重心权重 λ<sub>i</sub> 上乘以 1/w<sub>i</sub> 并归一化，大倾角地面与斜坡贴图严丝合缝。
            </div>
          </div>

          {/* Eq 3 */}
          <div
            style={{
              backgroundColor: COLORS.PAPER_ALT,
              border: `1.5px solid ${COLORS.RULE}`,
              borderRadius: 6,
              padding: '20px 24px',
              opacity: eqSpr3,
              transform: `translateX(${(1 - eqSpr3) * 20}px)`,
            }}
          >
            <div style={{ fontFamily: FONTS.MONO, fontSize: 13.5, color: COLORS.CORAL, fontWeight: 700, marginBottom: 8 }}>
              EQ (5) · 切线空间 TBN 与半角高光门控
            </div>
            <div style={{ fontFamily: FONTS.SERIF, fontSize: 22, color: COLORS.INK }}>
              g(N, H) = max(0, N·H)<sup>n<sub>s</sub></sup> &nbsp;（当 N·L &gt; 0，否则 0）
            </div>
            <div style={{ marginTop: 8, fontSize: 15.5, color: COLORS.GRAY, lineHeight: 1.5 }}>
              结合 Gram-Schmidt 正交化 TBN 矩阵与微表面粗糙度映射，背光面高光严密归零。
            </div>
          </div>
        </div>
      </div>
    </EditorialStage>
  );
};
