import { PPQ, type Composition } from './types.ts';

// Every tick ↔ time conversion goes through this file, so a tempo map can replace the single
// `bpm` later without touching the player or the editor.

type Tempo = Pick<Composition, 'bpm'>;

export const BEATS_PER_BAR = 4;
export const TICKS_PER_BAR = PPQ * BEATS_PER_BAR;

export const MIN_BPM = 20;
export const MAX_BPM = 300;

export const tickToSeconds = (c: Tempo, tick: number) => (tick / PPQ) * (60 / c.bpm);

export const secondsToTick = (c: Tempo, seconds: number) => ((seconds * c.bpm) / 60) * PPQ;

/** "bar.beat", both 1-based. */
export function formatPosition(tick: number) {
	const bar = Math.floor(tick / TICKS_PER_BAR) + 1;
	const beat = Math.floor((tick % TICKS_PER_BAR) / PPQ) + 1;
	return `${bar}.${beat}`;
}
