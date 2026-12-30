import type { NestId } from './nests.ts';
import type { SimEvent } from './types.ts';

const MUTE_KEY = 'turf:muted';

/** Seconds between two of the same, if that's more than for most: these go on all the time. */
const SELDOM: Record<string, number> = { sold: 4, 'fired:flame': 0.3, 'fired:bullet': 0.09, 'landed:bullet': 0.3 };

/** Every sound is synthesised on the spot; nothing to download. */
export class Sound {
	muted = localStorage.getItem(MUTE_KEY) === '1';
	#ctx: AudioContext | null = null;
	#out: GainNode | null = null;
	#noise: AudioBuffer | null = null;
	/** When each kind of sound was last heard, so a crowd doesn't turn into a roar. */
	#last = new Map<string, number>();

	setMuted(muted: boolean) {
		this.muted = muted;
		localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
	}

	/** Call from a click or key press: browsers don't allow sound before one. */
	unlock() {
		if (!this.#ctx) {
			this.#ctx = new AudioContext();
			this.#out = this.#ctx.createGain();
			this.#out.gain.value = 0.35;
			const limiter = this.#ctx.createDynamicsCompressor();
			this.#out.connect(limiter).connect(this.#ctx.destination);
			this.#noise = this.#ctx.createBuffer(1, this.#ctx.sampleRate / 2, this.#ctx.sampleRate);
			const data = this.#noise.getChannelData(0);
			for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		}
		if (this.#ctx.state === 'suspended') this.#ctx.resume();
	}

	destroy() {
		this.#ctx?.close();
		this.#ctx = null;
	}

	/** A note sliding from one pitch to another. */
	#tone(type: OscillatorType, from: number, to: number, time: number, volume = 0.3, delay = 0) {
		const ctx = this.#ctx!;
		const at = ctx.currentTime + delay;
		const osc = ctx.createOscillator();
		const amp = ctx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(from, at);
		osc.frequency.exponentialRampToValueAtTime(to, at + time);
		amp.gain.setValueAtTime(volume, at);
		amp.gain.exponentialRampToValueAtTime(0.001, at + time);
		osc.connect(amp).connect(this.#out!);
		osc.start(at);
		osc.stop(at + time);
	}

	/** A puff of noise below (or around) a frequency. */
	#hiss(frequency: number, time: number, volume = 0.3, filter: BiquadFilterType = 'lowpass') {
		const ctx = this.#ctx!;
		const source = ctx.createBufferSource();
		source.buffer = this.#noise;
		const tone = ctx.createBiquadFilter();
		tone.type = filter;
		tone.frequency.value = frequency;
		const amp = ctx.createGain();
		amp.gain.setValueAtTime(volume, ctx.currentTime);
		amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + time);
		source.connect(tone).connect(amp).connect(this.#out!);
		source.start();
		source.stop(ctx.currentTime + time);
	}

	/** Somebody sets out: a horn, or whatever they do instead. */
	#cry(nest: NestId) {
		const wild: Partial<Record<NestId, () => void>> = {
			den: () => { this.#tone('triangle', 290, 560, 0.45, 0.16); this.#tone('triangle', 560, 330, 1, 0.16, 0.4); },
			rookery: () => [0, 0.2, 0.48].forEach((t) => this.#tone('sawtooth', 760, 430, 0.14, 0.07, t)),
			pool: () => [0, 0.13, 0.3].forEach((t, i) => this.#tone('sine', 110 + i * 35, 330 + i * 60, 0.13, 0.3, t)),
			cave: () => { this.#tone('sawtooth', 92, 58, 0.8, 0.16); this.#hiss(300, 0.6, 0.35); },
			graveyard: () => { this.#tone('sine', 420, 610, 0.8, 0.1); this.#tone('sine', 610, 350, 1.1, 0.1, 0.7); }
		};
		(wild[nest] ?? (() => [233, 175].forEach((f, i) => this.#tone('sawtooth', f, f * 0.98, 0.35, 0.06, i * 0.2))))();
	}

	play(event: SimEvent) {
		if (this.muted || !this.#ctx || this.#ctx.state !== 'running') return;
		const name = 'shot' in event ? `${event.type}:${event.shot}` : event.type;
		const now = this.#ctx.currentTime;
		if (now - (this.#last.get(name) ?? -9) < (SELDOM[name] ?? 0.06)) return;
		this.#last.set(name, now);

		switch (name) {
			case 'placed': this.#tone('triangle', 220, 110, 0.12, 0.5); this.#hiss(700, 0.1, 0.3); break;
			case 'rushed': [0, 0.11, 0.22].forEach((at) => this.#tone('triangle', 340, 190, 0.07, 0.35, at)); break;
			case 'finished': [523, 659, 784].forEach((f, i) => this.#tone('triangle', f, f, 0.22, 0.25, i * 0.07)); break;
			case 'removed':
			case 'cleared': this.#hiss(1400, 0.2, 0.4); this.#tone('triangle', 180, 80, 0.15, 0.4); break;
			case 'sold': this.#tone('square', 1318, 1318, 0.07, 0.08); this.#tone('square', 1760, 1760, 0.2, 0.08, 0.07); break;
			case 'fired:ball': this.#tone('sine', 150, 42, 0.22, 0.8); this.#hiss(900, 0.14, 0.4); break;
			case 'fired:stone': this.#tone('triangle', 110, 240, 0.12, 0.4); this.#hiss(1600, 0.18, 0.25, 'bandpass'); break;
			case 'landed:stone': this.#hiss(420, 0.22, 0.6); this.#tone('sine', 120, 45, 0.18, 0.5); break;
			case 'fired:bolt': this.#tone('sawtooth', 330, 140, 0.12, 0.14); this.#hiss(2600, 0.09, 0.22, 'bandpass'); break;
			case 'landed:bolt': this.#hiss(900, 0.06, 0.25); break;
			case 'fired:shell': this.#tone('sine', 120, 34, 0.35, 0.8); this.#hiss(700, 0.25, 0.45); break;
			case 'landed:shell': this.#hiss(500, 0.6, 0.9); this.#tone('sine', 80, 28, 0.5, 0.8); break;
			case 'fired:tar': this.#tone('sine', 190, 90, 0.18, 0.25); break;
			case 'landed:tar': this.#hiss(500, 0.35, 0.3); break;
			case 'fired:flame': this.#hiss(900, 0.45, 0.22); break;
			case 'fired:bullet': this.#hiss(2400, 0.05, 0.3, 'bandpass'); break;
			case 'zapped': this.#hiss(5200, 0.16, 0.4, 'highpass'); this.#tone('sawtooth', 1500, 90, 0.16, 0.14); break;
			case 'landed:pot': this.#hiss(3200, 0.12, 0.3, 'bandpass'); break;
			case 'whacked': this.#hiss(1100, 0.05, 0.16, 'bandpass'); break;
			case 'beaten': this.#tone('square', 700, 160, 0.18, 0.1); break;
			case 'stole': this.#tone('square', 420, 840, 0.12, 0.1); break;
			case 'wrecked': this.#hiss(600, 0.5, 0.7); this.#tone('sawtooth', 100, 35, 0.4, 0.3); break;
			case 'party': if ('nest' in event) this.#cry(event.nest.type); break;
			case 'raid': [196, 196, 262].forEach((f, i) => this.#tone('sawtooth', f, f * 0.98, i === 2 ? 0.7 : 0.18, 0.07, i * 0.22)); break;
			case 'dusk': this.#tone('sine', 392, 330, 0.5, 0.12); this.#tone('sine', 392, 262, 0.9, 0.12, 0.6); break;
			case 'dawn': [523, 659, 880].forEach((f, i) => this.#tone('sine', f, f, 0.35, 0.1, i * 0.16)); break;
			case 'settled': this.#hiss(160, 1.4, 0.9); this.#tone('sine', 62, 38, 1.2, 0.6); break;
			case 'sprouted': this.#tone('triangle', 260, 420, 0.12, 0.12); break;
			case 'smashed': this.#hiss(420, 0.9, 1); this.#tone('sine', 90, 30, 0.8, 0.8); [392, 523, 659, 784].forEach((f, i) => this.#tone('triangle', f, f, 0.35, 0.22, 0.25 + i * 0.09)); break;
			case 'opened': this.#hiss(1800, 0.5, 0.4); [330, 440, 554].forEach((f, i) => this.#tone('sine', f, f, 0.4, 0.22, i * 0.12)); break;
			case 'fell': [220, 208, 165, 110].forEach((f, i) => this.#tone('sawtooth', f, f * 0.97, 0.6, 0.14, i * 0.28)); break;
		}
	}
}
