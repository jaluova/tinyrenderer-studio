import React from 'react';
import { V2_COLORS, V2_FONTS } from '../design/tokens';

export interface BrowserFrameProps {
  urlText: string;
  showCursor?: boolean;
  width?: number;
  height?: number;
  children: React.ReactNode;
}

/**
 * Clean minimal light editorial browser chrome (single address bar, zero decorative dots/buttons).
 */
export const BrowserFrame: React.FC<BrowserFrameProps> = ({
  urlText,
  showCursor = false,
  width = 1320,
  height = 825,
  children,
}) => {
  const barH = 44;

  return (
    <div
      style={{
        width,
        height: height + barH,
        borderRadius: 10,
        overflow: 'hidden',
        backgroundColor: '#12151D',
        border: `1px solid ${V2_COLORS.paperRule}`,
        boxShadow: '0 28px 80px rgba(0, 0, 0, 0.58)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Minimal Single Address Bar */}
      <div
        style={{
          height: barH,
          flexShrink: 0,
          backgroundColor: '#EAE6DC',
          borderBottom: `1px solid ${V2_COLORS.paperRule}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 20px',
        }}
      >
        <div
          style={{
            minWidth: 420,
            padding: '5px 18px',
            borderRadius: 6,
            backgroundColor: '#FFFFFF',
            border: '1px solid #D4CFC3',
            fontFamily: V2_FONTS.MONO,
            fontSize: 13.5,
            letterSpacing: '0.03em',
            color: V2_COLORS.paperInk,
            textAlign: 'center',
          }}
        >
          {urlText}
          {showCursor && (
            <span style={{ color: '#0F766E', marginLeft: 1 }}>|</span>
          )}
        </div>
      </div>

      {/* Viewport */}
      <div
        style={{
          position: 'relative',
          width,
          height,
          overflow: 'hidden',
          backgroundColor: '#0E1117',
        }}
      >
        {children}
      </div>
    </div>
  );
};
