import { HIGHEST_PITCH, INSTRUMENT_IDS, LOWEST_PITCH, type Composition, type Note, type Track } from './types.ts';
import { MAX_BPM, MIN_BPM, TICKS_PER_BAR } from './timing.ts';

export const MAX_TITLE = 100;
const MAX_TRACKS = 16;
const MAX_NOTES = 20_000;
const MAX_ID = 40;
/** 1000 bars; a sanity cap, not a musical limit. */
const MAX_TICK = 1000 * TICKS_PER_BAR;

/** Short random id, unique enough within one composition (crypto.randomUUID needs a secure context). */
export const newId = () => Math.random().toString(36).slice(2, 10);

export const DEFAULT_VELOCITY = 0.8;

export const emptyComposition = (): Composition => ({
	version: 1,
	title: '',
	bpm: 120,
	tracks: [{ id: newId(), instrument: 'piano', notes: [] }]
});

/** Tick where the last note ends (0 when empty). */
export const compositionEnd = (c: Composition) =>
	Math.max(0, ...c.tracks.flatMap((t) => t.notes.map((n) => n.start + n.duration)));

const isInt = (v: unknown, min: number, max: number): v is number =>
	Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isNum = (v: unknown, min: number, max: number): v is number =>
	typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= MAX_ID;

function parseNote(v: any): Note | null {
	if (!v || typeof v !== 'object') return null;
	const { id, pitch, start, duration, velocity, muted } = v;
	if (!isId(id) || !isInt(pitch, LOWEST_PITCH, HIGHEST_PITCH) || !isInt(start, 0, MAX_TICK)) return null;
	if (!isInt(duration, 1, MAX_TICK) || !isNum(velocity, 0, 1)) return null;
	return { id, pitch, start, duration, velocity, ...(muted === true && { muted }) };
}

function parseTrack(v: any): Track | null {
	if (!v || typeof v !== 'object' || !isId(v.id) || !INSTRUMENT_IDS.includes(v.instrument)) return null;
	if (!Array.isArray(v.notes) || v.notes.length > MAX_NOTES) return null;
	const notes = v.notes.map(parseNote);
	if (notes.includes(null)) return null;
	return { id: v.id, instrument: v.instrument, notes };
}

/**
 * Validates untrusted input (a request body or a stored document) and returns a clean copy
 * with only known fields, or null. New fields must be added here to be saved.
 */
export function parseComposition(v: any): Composition | null {
	if (!v || typeof v !== 'object' || v.version !== 1) return null;
	if (typeof v.title !== 'string' || v.title.length > MAX_TITLE || !isNum(v.bpm, MIN_BPM, MAX_BPM)) return null;
	if (!Array.isArray(v.tracks) || v.tracks.length < 1 || v.tracks.length > MAX_TRACKS) return null;
	const tracks = v.tracks.map(parseTrack);
	if (tracks.includes(null)) return null;
	if (tracks.reduce((sum: number, t: Track) => sum + t.notes.length, 0) > MAX_NOTES) return null;
	return { version: 1, title: v.title, bpm: v.bpm, tracks };
}
