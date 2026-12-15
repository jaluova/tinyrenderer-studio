import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { BrowserFrame } from '../components/BrowserFrame';
import { ShotShell } from '../components/ShotShell';
import { Subtitle, SubtitleCue } from '../components/Subtitle';
import { V2_COLORS, V2_FONTS } from '../design/tokens';
import { crispSpring, easeProgress } from '../lib/beat';

const URL_FULL = 'https://cg.alpharho.top/';

const SUBS: SubtitleCue[] = [
  { start: 26, end: 232, text: '刚才看到的每一帧，现在就能直接在浏览器里实时跑。' },
];

export const ShotReveal: React.FC = () => {
  const frame = useCurrentFrame(); // 0..240

  // Smoothly pull out helmet inside light browser window (f10..95)
  const shrink = crispSpring(frame, 10);
  const chromeReveal = easeProgress(frame, 18, 64);

  // Type URL from f55..135
  const typedCount = Math.floor(
    interpolate(frame, [55, 135], [0, URL_FULL.length], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );
  const urlText = URL_FULL.slice(0, typedCount);
  const cursorBlink = frame >= 50 && frame < 165 && Math.floor(frame / 10) % 2 === 0;

  // Crossfade from final turntable frame into crisp still frame 0 of Studio Stage (f140..200)
  const studioReveal = easeProgress(frame, 140, 200);
  const badgeEnter = crispSpring(frame, 155);

  const frameScale = interpolate(shrink, [0, 1], [1.46, 1.0]);

  return (
    <ShotShell dur={240} theme="dark" pushEnd={1.02}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingBottom: 42,
        }}
      >
        <div
          style={{
            transform: `scale(${frameScale})`,
            transformOrigin: 'center center',
            opacity: chromeReveal * 0.99 + 0.01,
          }}
        >
          <BrowserFrame
            urlText={urlText || 'about:blank'}
            showCursor={cursorBlink}
            width={1260}
            height={788}
          >
            {/* Finale final frame settling cleanly inside canvas */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#0E1117',
                opacity: 1 - studioReveal,
              }}
            >
              <Img
                src={staticFile('media/v2/finale/f_159.png')}
                style={{ width: 660, height: 660, objectFit: 'contain' }}
              />
            </div>

            {/* Live Studio first frame fading in deterministically */}
            {studioReveal > 0.005 && (
              <div style={{ position: 'absolute', inset: 0, opacity: studioReveal }}>
                <Img
                  src={staticFile('media/v2/studio_tab1_frame0.png')}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
            )}
          </BrowserFrame>
        </div>
      </div>

      {/* Minimal Top-Left WASM Badge */}
      {frame >= 155 && (
        <div
          style={{
            position: 'absolute',
            left: 64,
            top: 40,
            fontFamily: V2_FONTS.MONO,
            fontSize: 13.5,
            letterSpacing: '0.08em',
            color: V2_COLORS.teal,
            opacity: badgeEnter,
          }}
        >
          WASM + CANVAS 2D putImageData · ZERO WEBGL
        </div>
      )}

      <Subtitle cues={SUBS} theme="dark" bottom={42} />
    </ShotShell>
  );
};
