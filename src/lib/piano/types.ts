import type { Player } from '#lib/players.ts';

/** Ticks per quarter note. Note positions and lengths are whole ticks, independent of tempo. */
export const PPQ = 480;

/** The 88 keys of a piano, as MIDI note numbers (A0 – C8). */
export const LOWEST_PITCH = 21;
export const HIGHEST_PITCH = 108;

export const INSTRUMENT_IDS = ['piano'] as const;
export type InstrumentId = (typeof INSTRUMENT_IDS)[number];

export interface Note {
	id: string;
	/** MIDI note number. */
	pitch: number;
	/** Start, in ticks from the beginning. */
	start: number;
	/** Length in ticks (≥ 1). */
	duration: number;
	/** 0–1. */
	velocity: number;
	/** Silenced: kept in the composition but not played. Absent rather than false. */
	muted?: true;
}

export interface Track {
	id: string;
	instrument: InstrumentId;
	notes: Note[];
}

/**
 * What gets saved. Everything musical lives here; view state (zoom, scroll, cursor) does not.
 * Bump `version` and migrate in `parseComposition` when the shape changes incompatibly.
 */
export interface Composition {
	version: 1;
	title: string;
	/** Quarter notes per minute. Read it only through timing.ts. */
	bpm: number;
	tracks: Track[];
}

export interface CompositionSummary {
	id: string;
	title: string;
	player: Player;
	/** ISO timestamp. */
	updatedAt: string;
}
