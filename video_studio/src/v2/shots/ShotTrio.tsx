import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';
import { Hud } from '../components/Hud';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring } from '../lib/beat';

const SUBS: SubtitleCue[] = [
  { start: 20, end: 310, text: '扫码，亲自转一转这个纯 CPU 渲染器。' },
];

export const ShotTrio: React.FC = () => {
  const frame = useCurrentFrame(); // 0..320

  const headerP = crispSpring(frame, 4);
  const codeP = crispSpring(frame, 18);
  const reportP = crispSpring(frame, 24);
  const qrP = crispSpring(frame, 30);
  const helmetP = crispSpring(frame, 10);

  return (
    <ShotShell dur={320} theme="dark" pushEnd={1.03}>
      <div
        style={{
          position: 'absolute',
          top: 94,
          left: 88,
          right: 72,
          bottom: 108,
          display: 'grid',
          gridTemplateColumns: '1.1fr 0.9fr',
          gap: 48,
          alignItems: 'center',
        }}
      >
        {/* Left: Title + Clean Three Deliverables (staggered 6 frames apart, zero card borders) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
          <div style={{ opacity: headerP, transform: `translateY(${(1 - headerP) * 14}px)` }}>
            <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 13.5, color: V2_COLORS.teal, letterSpacing: '0.12em' }}>
              DELIVERABLES · 代码 · 报告 · 工作台
            </div>
            <h2 style={{ margin: '10px 0 0', fontFamily: V2_FONTS.SERIF, fontSize: 52, color: V2_COLORS.ink }}>
              完整实现与在线复现
            </h2>
          </div>

          <div style={{ display: 'flex', gap: 44, alignItems: 'flex-start' }}>
            {/* 1. Source Code Directory Tree */}
            <div
              style={{
                opacity: codeP,
                transform: `translateY(${(1 - codeP) * 20}px)`,
                fontFamily: V2_FONTS.MONO,
                fontSize: 14,
                lineHeight: 1.72,
                color: V2_COLORS.muted,
              }}
            >
              <div style={{ color: V2_COLORS.ink, fontWeight: 700, marginBottom: 6 }}>01 · 源码工程 src/</div>
              <div>
                <span style={{ color: V2_COLORS.teal }}>├─ core/</span> math · camera · mesh · renderer
              </div>
              <div>├─ cli/ main.cpp</div>
              <div>├─ viewer/ main.cpp (SDL2)</div>
              <div>└─ web/ wasm_bridge.cpp</div>
            </div>

            {/* 2. 6-Page PDF Report Thumbnail */}
            <div
              style={{
                opacity: reportP,
                transform: `translateY(${(1 - reportP) * 20}px)`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
              }}
            >
              <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 14, color: V2_COLORS.ink, fontWeight: 700, marginBottom: 10 }}>
                02 · 技术报告 (6页)
              </div>
              <Img
                src={staticFile('media/v2/trio/report_p1.png')}
                style={{
                  width: 176,
                  height: 'auto',
                  display: 'block',
                  borderRadius: 3,
                  boxShadow: '0 14px 36px rgba(0, 0, 0, 0.55)',
                }}
              />
            </div>

            {/* 3. Live Website + Crisp 220px White QR Code */}
            <div
              style={{
                opacity: qrP,
                transform: `translateY(${(1 - qrP) * 20}px)`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
              }}
            >
              <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 14, color: V2_COLORS.ink, fontWeight: 700, marginBottom: 10 }}>
                03 · 在线工作台
              </div>
              <div style={{ backgroundColor: '#FFFFFF', padding: 10, borderRadius: 4 }}>
                <Img
                  src={staticFile('media/v2/trio/qr_cg.svg')}
                  style={{ width: 200, height: 200, display: 'block' }}
                />
              </div>
              <div style={{ fontFamily: V2_FONTS.MONO, fontSize: 14.5, color: V2_COLORS.teal, marginTop: 10 }}>
                https://cg.alpharho.top/
              </div>
            </div>
          </div>
        </div>

        {/* Right: Hero Helmet Standing Cleanly */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: helmetP,
            transform: `scale(${0.92 + 0.08 * helmetP})`,
          }}
        >
          <Img
            src={staticFile('media/v2/finale/f_000.png')}
            style={{ width: 820, height: 820, objectFit: 'contain', display: 'block' }}
          />
        </div>
      </div>

      <Hud levelText="TINYRENDERER · END-TO-END" cpuMsText="100% CPU · C++17" delay={0} />
      <Subtitle cues={SUBS} theme="dark" />
    </ShotShell>
  );
};
