import { frequency } from '../pitch.ts';
import type { Instrument } from './index.ts';

/** [harmonic, waveform, level] — a few partials through a closing low-pass sound roughly like a struck string. */
const PARTIALS: [number, OscillatorType, number][] = [
	[1, 'triangle', 1],
	[2, 'sine', 0.35],
	[3, 'sine', 0.12],
	[4, 'sine', 0.05]
];
const ATTACK = 0.004;
const RELEASE = 0.08;

/** Synthesised piano; no samples to load. */
export const piano: Instrument = {
	name: 'Piano',
	play(ctx, out, { pitch, velocity }, when, duration) {
		const f = frequency(pitch);
		// Low strings ring for seconds, high ones die quickly.
		const decay = Math.min(6, Math.max(0.5, 3 * 2 ** ((48 - pitch) / 24)));
		const peak = 0.2 * velocity;

		const filter = ctx.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.setValueAtTime(Math.min(16000, f * (3 + 9 * velocity)), when);
		filter.frequency.exponentialRampToValueAtTime(Math.max(200, f * 1.5), when + decay);

		const amp = ctx.createGain();
		amp.gain.value = 0;
		amp.gain.setValueAtTime(0, when);
		amp.gain.linearRampToValueAtTime(peak, when + ATTACK);
		amp.gain.setTargetAtTime(0, when + ATTACK, decay / 4);
		filter.connect(amp).connect(out);

		const oscs = PARTIALS.filter(([h]) => f * h < 18000).map(([h, type, level]) => {
			const osc = ctx.createOscillator();
			osc.type = type;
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
