import type { InstrumentId, Note } from '../types.ts';
import { piano } from './piano.ts';

/** A sounding note. */
export interface Voice {
	/** Releases the note early (AudioContext time), e.g. when playback is paused. */
	stop(at: number): void;
}

export interface Instrument {
	name: string;
	/**
	 * Schedules one note: starts at `when` and releases at `when + duration` (AudioContext seconds).
	 * Gets the whole note so per-note settings added later reach the instrument.
	 */
	play(ctx: AudioContext, out: AudioNode, note: Pick<Note, 'pitch' | 'velocity'>, when: number, duration: number): Voice;
}

/** Add an instrument: implement `Instrument`, add its id to INSTRUMENT_IDS and register it here. */
export const INSTRUMENTS: Record<InstrumentId, Instrument> = { piano };
