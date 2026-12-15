export { FPS, VIDEO_H, VIDEO_W } from '../../design/tokens';
import { FONTS as V1_FONTS } from '../../design/tokens';

export const V2_COLORS = {
  void: '#07080B',
  ink: '#ECE8DF',
  muted: '#8A8F98',
  teal: '#5FD4B4',
  warn: '#E0705C',
  paper: '#F6F4EF',
  paperInk: '#1B1F27',
  paperMuted: '#5D6472',
  paperRule: '#D4CFC3',
} as const;

export const V2_FONTS = {
  SERIF: V1_FONTS.SERIF,
  SANS: V1_FONTS.SANS,
  MONO: V1_FONTS.MONO,
} as const;
