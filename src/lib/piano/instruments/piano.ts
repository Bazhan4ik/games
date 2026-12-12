import { frequency } from '../pitch.ts';
import type { Instrument } from './index.ts';

// Tone settings. Each note is a few sine waves (the pitch and its overtones) through a low-pass
// filter that starts bright and closes as the note fades, like a struck string.

/**
 * [multiple of the pitch, level]. Mostly the pitch itself, with faint overtones: a soft, round tone.
 * Higher levels on 2–4 sound brighter and harder. The 1.0017 copy is 3 cents sharp; the slow
 * beating against the pitch adds a little warmth.
 */
const PARTIALS: [number, number][] = [
	[1, 1],
	[1.0017, 0.3],
	[2, 0.2],
	[3, 0.06],
	[4, 0.02]
];
/** Loudness of a note at full velocity. */
const VOLUME = 0.12;
/** How far above the pitch the filter starts open; lower is mellower and duller. */
const BRIGHTNESS = 2;
/** Fade-in, in seconds. A few milliseconds takes the click off the start. */
const ATTACK = 0.015;
/** Fade-out after the note ends, in seconds. */
const RELEASE = 0.2;
/** How long a note rings (seconds) around middle C; lower notes ring longer, higher ones shorter. */
const RING = 3;

/** Synthesised piano; no samples to load. */
export const piano: Instrument = {
	name: 'Piano',
	play(ctx, out, { pitch, velocity }, when, duration) {
		const f = frequency(pitch);
		const decay = Math.min(6, Math.max(0.5, RING * 2 ** ((48 - pitch) / 24)));

		const filter = ctx.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.setValueAtTime(Math.min(8000, f * (1 + BRIGHTNESS * velocity)), when);
		filter.frequency.exponentialRampToValueAtTime(Math.max(200, f * 1.2), when + decay);

		const amp = ctx.createGain();
		amp.gain.value = 0;
		amp.gain.setValueAtTime(0, when);
		amp.gain.linearRampToValueAtTime(VOLUME * velocity, when + ATTACK);
		amp.gain.setTargetAtTime(0, when + ATTACK, decay / 4);
		filter.connect(amp).connect(out);

		const oscs = PARTIALS.filter(([h]) => f * h < 18000).map(([h, level]) => {
			const osc = ctx.createOscillator();
			osc.type = 'sine';
			osc.frequency.value = f * h;
			const g = ctx.createGain();
			g.gain.value = level;
			osc.connect(g).connect(filter);
			osc.start(when);
			return osc;
		});

		const release = (at: number) => {
			amp.gain.cancelScheduledValues(at);
			amp.gain.setTargetAtTime(0, at, RELEASE / 3);
			for (const osc of oscs) osc.stop(at + RELEASE * 2);
		};
		release(when + duration);
		oscs[0].onended = () => amp.disconnect();

		// Not started yet: a stop at its own start time means it never sounds.
		return { stop: (at) => (at <= when ? oscs.forEach((osc) => osc.stop(when)) : release(at)) };
	}
};
