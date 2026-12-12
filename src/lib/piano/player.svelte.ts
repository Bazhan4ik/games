import { compositionEnd } from './composition.ts';
import { INSTRUMENTS, type Instrument, type Voice } from './instruments/index.ts';
import { secondsToTick, tickToSeconds } from './timing.ts';
import type { Composition, InstrumentId, Note } from './types.ts';

/** Audio scheduled ahead of the playhead, in seconds. Must outlast the gap between passes. */
const LOOKAHEAD = 0.2;
const INTERVAL_MS = 50;
const START_DELAY = 0.05;

/**
 * Plays a composition with Web Audio. Notes are scheduled a little ahead in short passes
 * (rather than all at once) so edits made while playing are heard.
 */
export class Player {
	playing = $state(false);
	/** Playhead in ticks: moves while playing, stays where playback stopped. */
	tick = $state(0);

	#composition: () => Composition;
	#ctx: AudioContext | null = null;
	#out: AudioNode | null = null;
	/** Voice → AudioContext time it ends, so stale ones can be dropped. */
	#voices = new Map<Voice, number>();
	/** AudioContext time at which composition time `#from` is heard. */
	#origin = 0;
	/** Composition time (seconds) playback started from. */
	#from = 0;
	/** Composition time up to which notes have been scheduled. */
	#scheduled = 0;
	#timer: ReturnType<typeof setInterval> | undefined;
	#frame = 0;

	/** `composition` is read on every pass, so it always plays the latest edits. */
	constructor(composition: () => Composition) {
		this.#composition = composition;
	}

	/** The AudioContext is created on first use: browsers only allow audio after a user gesture. */
	#audio() {
		if (!this.#ctx) {
			this.#ctx = new AudioContext();
			// Keeps chords from clipping.
			this.#out = this.#ctx.createDynamicsCompressor();
			this.#out.connect(this.#ctx.destination);
		}
		if (this.#ctx.state === 'suspended') this.#ctx.resume();
		return { ctx: this.#ctx, out: this.#out! };
	}

	/** Composition time being heard right now. */
	#now() {
		return this.#from + this.#ctx!.currentTime - this.#origin;
	}

	/** Plays from `fromTick`, restarting if already playing. */
	play(fromTick: number) {
		if (this.playing) this.#halt(true);
		const { ctx } = this.#audio();
		const c = this.#composition();
		this.#from = this.#scheduled = tickToSeconds(c, fromTick);
		this.#origin = ctx.currentTime + START_DELAY;
		this.tick = fromTick;
		this.playing = true;

		// Notes already sounding at the start play from there, for what's left of them.
		for (const { note, instrument, start, end } of this.#notes(c)) {
			if (start < this.#from && end > this.#from) this.#voice(instrument, note, this.#origin, end - this.#from);
		}
		this.#schedule();
		this.#timer = setInterval(() => this.#schedule(), INTERVAL_MS);
		const frame = () => {
			this.tick = Math.max(fromTick, secondsToTick(this.#composition(), this.#now()));
			this.#frame = requestAnimationFrame(frame);
		};
		this.#frame = requestAnimationFrame(frame);
	}

	/** Stops right away, leaving the playhead where it stopped. */
	pause() {
		if (!this.playing) return;
		this.tick = Math.max(0, Math.round(secondsToTick(this.#composition(), this.#now())));
		this.#halt(true);
	}

	/** Plays one note immediately (e.g. when it's placed or a key is clicked). */
	preview(pitch: number, instrument: InstrumentId = 'piano') {
		const { ctx, out } = this.#audio();
		INSTRUMENTS[instrument].play(ctx, out, { pitch, velocity: 0.8 }, ctx.currentTime, 0.3);
	}

	destroy() {
		this.#halt(true);
		this.#ctx?.close();
		this.#ctx = null;
	}

	/** Every note that plays (not silenced), with its start and end in seconds. */
	*#notes(c: Composition) {
		for (const track of c.tracks) {
			const instrument = INSTRUMENTS[track.instrument];
			for (const note of track.notes) {
				if (note.muted) continue;
				yield { note, instrument, start: tickToSeconds(c, note.start), end: tickToSeconds(c, note.start + note.duration) };
			}
		}
	}

	#voice(instrument: Instrument, note: Note, when: number, length: number) {
		const { ctx, out } = this.#audio();
		this.#voices.set(instrument.play(ctx, out, note, when, length), when + length);
	}

	#schedule() {
		const c = this.#composition();
		const now = this.#now();
		// Ran past the last note: stop, letting the final notes ring out.
		if (now > tickToSeconds(c, compositionEnd(c))) return this.#halt(false);

		const until = now + LOOKAHEAD;
		for (const { note, instrument, start, end } of this.#notes(c)) {
			if (start >= this.#scheduled && start < until) this.#voice(instrument, note, this.#origin + start - this.#from, end - start);
		}
		this.#scheduled = until;

		const time = this.#ctx!.currentTime;
		for (const [voice, end] of this.#voices) if (end < time) this.#voices.delete(voice);
	}

	#halt(cut: boolean) {
		clearInterval(this.#timer);
		cancelAnimationFrame(this.#frame);
		if (cut && this.#ctx) for (const voice of this.#voices.keys()) voice.stop(this.#ctx.currentTime);
		this.#voices.clear();
		this.playing = false;
	}
}
