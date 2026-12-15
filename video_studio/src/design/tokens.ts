export const VIDEO_W = 1920;
export const VIDEO_H = 1080;
export const FPS = 30;
export const BPM = 90;
export const BEAT = 20; // frames per beat (2/3 s)
export const BAR = 80;  // frames per 4/4 bar (2.667 s)
export const TOTAL_FRAMES = 6240; // 208.0 s = 78 bars

export const SCENE_RANGES = {
  s01: { from: 0, dur: 300, act: '01 / 05 · 纯 CPU 引擎与一核三端' },
  s02: { from: 300, dur: 420, act: '01 / 05 · 一核三端工程架构' },
  s03: { from: 720, dur: 360, act: '02 / 05 · 光栅化几何与核心方程' },
  s04: { from: 1080, dur: 440, act: '02 / 05 · 纯 CPU 360° 实时光栅' },
  s05: { from: 1520, dur: 480, act: '02 / 05 · 七种调试通道对齐审视' },
  s06: { from: 2000, dur: 480, act: '03 / 05 · 数值边界消融验证' },
  s07: { from: 2480, dur: 640, act: '03 / 05 · 着色、滤波与纹理修正' },
  s08: { from: 3120, dur: 200, act: '04 / 05 · Phase 2 核心命题' },
  s09: { from: 3320, dur: 560, act: '04 / 05 · 三路同步旋转与等面数对照' },
  s10: { from: 3880, dur: 560, act: '04 / 05 · 全量实验帕累托分析' },
  s11: { from: 4440, dur: 440, act: '04 / 05 · 阿波罗登月舱 CAD 跨资产验证' },
  s12: { from: 4880, dur: 1000, act: '05 / 05 · Studio 2.0 网页端与原生工作台' },
  s13: { from: 5880, dur: 360, act: '05 / 05 · 开源复现与在线体验' },
} as const;

export const COLORS = {
  // Light Editorial Paper (matching report/report.tex)
  PAPER: '#F6F4EF',
  PAPER_ALT: '#FFFFFF',
  INK: '#111827',
  GRAY: '#4A5566',
  MUTED: '#64748B',
  BLUE: '#244889',
  RULE: '#BDCADB',
  RULE_FAINT: '#E4E0D6',
  TINT: '#EDF2F9',
  TEAL: '#0F766E',
  TEAL_TINT: '#E6F4F1',
  CORAL: '#C2410C',
  CORAL_TINT: '#FDF0EB',
  GOLD: '#9A6700',

  // Dark Matte Obsidian (3D / Darkroom scenes)
  DARK_BG: '#0E1117',
  DARK_SURFACE: '#161B24',
  DARK_ELEVATED: '#1D2430',
  DARK_RULE: '#2A3342',
  DARK_INK: '#F4F2EC',
  DARK_GRAY: '#9CA8B8',
  DARK_BLUE: '#7B9DF2',
  DARK_TEAL: '#34D399',
  DARK_CORAL: '#FB7185',
  DARK_GOLD: '#E8B84B',
} as const;

export const FONTS = {
  SERIF: '"Source Han Serif CN", "Songti SC", "STSong", Georgia, serif',
  SANS: '"Source Han Sans CN", "PingFang SC", "Hiragino Sans GB", "Heiti SC", sans-serif',
  MONO: '"SF Mono", "Menlo", "Monaco", monospace',
} as const;
