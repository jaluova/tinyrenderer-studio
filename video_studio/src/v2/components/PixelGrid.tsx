import React from 'react';

export interface PixelGridProps {
  cellSize: number;
  offsetX?: number;
  offsetY?: number;
  lineColor?: string;
  opacity?: number;
}

export const PixelGrid: React.FC<PixelGridProps> = ({
  cellSize,
  offsetX = 0,
  offsetY = 0,
  lineColor = 'rgba(236, 232, 223, 0.14)',
  opacity = 1,
}) => {
  if (opacity <= 0.005 || cellSize < 2) {
    return null;
  }

  const modX = ((offsetX % cellSize) + cellSize) % cellSize;
  const modY = ((offsetY % cellSize) + cellSize) % cellSize;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity,
        pointerEvents: 'none',
        backgroundImage: `
          repeating-linear-gradient(
            to right,
            ${lineColor} 0px,
            ${lineColor} 1px,
            transparent 1px,
            transparent ${cellSize}px
          ),
          repeating-linear-gradient(
            to bottom,
            ${lineColor} 0px,
            ${lineColor} 1px,
            transparent 1px,
            transparent ${cellSize}px
          )
        `,
        backgroundPosition: `${modX}px ${modY}px`,
      }}
    />
  );
};
