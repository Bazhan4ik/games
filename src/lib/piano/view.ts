import { HIGHEST_PITCH, LOWEST_PITCH, PPQ } from './types.ts';

// Editor geometry. Pixels ↔ ticks/pitches only convert here, so zoom can be added in one place.

export const ROW_HEIGHT = 16;
export const KEYS_WIDTH = 72;
export const RULER_HEIGHT = 28;
/** Grid resolution: one column is a sixteenth note. */
export const SNAP = PPQ / 4;
export const COLUMN_WIDTH = 22;
/** Length of a freshly placed note, in columns, until changed in the editor: a half note. */
export const DEFAULT_NOTE_COLUMNS = 8;
export const MAX_NOTE_COLUMNS = 64;
/** Empty bars kept after the last note, so there's always room to keep writing. */
export const TRAILING_BARS = 4;
export const MIN_BARS = 16;

const PX_PER_TICK = COLUMN_WIDTH / SNAP;

/** Top to bottom, as drawn. */
export const PITCHES = Array.from({ length: HIGHEST_PITCH - LOWEST_PITCH + 1 }, (_, i) => HIGHEST_PITCH - i);
export const GRID_HEIGHT = PITCHES.length * ROW_HEIGHT;

export const pitchToY = (pitch: number) => (HIGHEST_PITCH - pitch) * ROW_HEIGHT;
export const yToPitch = (y: number) => clampPitch(HIGHEST_PITCH - Math.floor(y / ROW_HEIGHT));
export const clampPitch = (pitch: number) => Math.min(HIGHEST_PITCH, Math.max(LOWEST_PITCH, pitch));

export const tickToX = (tick: number) => tick * PX_PER_TICK;
export const xToTick = (x: number) => x / PX_PER_TICK;

/** To the nearest grid line. */
export const snap = (tick: number) => Math.round(tick / SNAP) * SNAP;
/** To the grid line at or before. */
export const snapDown = (tick: number) => Math.floor(tick / SNAP) * SNAP;
