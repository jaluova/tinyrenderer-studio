import timelineData from './timeline.json';

export interface ShotSpec {
  id: string;
  from: number;
  dur: number;
  act: string;
  level: number | null;
  title: string;
  stamp?: boolean;
  stampOffset?: number;
  countdownAt?: number;
  beatTicks?: number[];
}

export const TIMELINE_FPS = timelineData.fps;
export const TIMELINE_BPM = timelineData.bpm;
export const TOTAL_BARS = timelineData.totalBars;
export const TOTAL_V2_FRAMES = timelineData.totalFrames;
export const SHOTS: ShotSpec[] = timelineData.shots as ShotSpec[];

export const SHOT_MAP: Record<string, ShotSpec> = Object.fromEntries(
  SHOTS.map((s) => [s.id, s]),
);
