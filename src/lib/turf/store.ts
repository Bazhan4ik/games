import { packSave, parseSave } from './save.ts';
import type { Save } from './types.ts';
import type { Player } from '#lib/players.ts';

/** A base as the server has it. `rev` counts how often it was saved there. */
export interface Stored {
	save: Save | null;
	rev: number;
	/** Seconds since it was, by the server's clock. Only for somebody else's. */
	age?: number;
}

function parse(text: string): Partial<Stored> {
	try {
		return JSON.parse(text) ?? {};
	} catch {
		return {};
	}
}

/**
 * Where a base is kept: in the database, so it can be played on any device. This browser has a copy that's saved
 * more often, for when it's closed or offline before the last bit was sent.
 */
export class Store {
	#key: string;
	#rev: number;
	#sending = false;
	/** Somebody else has played on: whatever happens here can't be saved any more. */
	lost = false;
	/** The last time it was sent it didn't arrive. */
	failing = false;

	constructor(player: Player, rev: number) {
		this.#key = `turf:${player}`;
		this.#rev = rev;
	}

	/** The newest there is, or null if there's none that this version of the game can go on with. */
	load(server: Save | null): Save | null {
		const { rev, save } = parse(this.#read() ?? '');
		const here = parseSave(save);
		// What's here goes on from what's there, unless it was played somewhere else since.
		return here && rev === this.#rev && (!server || here.savedAt > server.savedAt) ? here : server;
	}

	#read() {
		try {
			return localStorage.getItem(this.#key);
		} catch {
			return null;
		}
	}

	#write(text: string) {
		try {
			localStorage.setItem(this.#key, text);
		} catch {
			// Full or blocked. It's in the database anyway.
		}
	}

	/** Saves it in this browser. `at` is the time of day (epoch ms) up to which it has been played. */
	keep(save: Save, at: number): string {
		const text = JSON.stringify({ rev: this.#rev, save: packSave(save, at) });
		if (!this.lost) this.#write(text);
		return text;
	}

	/** And in the database, unless that's being done already. */
	async send(save: Save, at: number) {
		if (this.#sending || this.lost) return;
		this.#sending = true;
		const body = this.keep(save, at);
		try {
			const res = await fetch('/api/turf', { method: 'PUT', headers: { 'content-type': 'application/json' }, body });
			if (res.status === 409) this.lost = true;
			else if (res.ok) {
				this.#rev = (await res.json()).rev;
				// The copy in this browser has to go on from there.
				this.#write(body.replace(/^\{"rev":\d+/, `{"rev":${this.#rev}`));
			}
			this.failing = !res.ok && !this.lost;
		} catch {
			this.failing = true;
		}
		this.#sending = false;
	}
}

/** Somebody else's base, to look at. There's no way to save anything here, and the server wouldn't take it. */
export class Peek {
	#player: Player;
	#rev: number;

	constructor(player: Player, rev: number) {
		this.#player = player;
		this.#rev = rev;
	}

	/** How it is by now, or null if it hasn't been saved since the last time. */
	async news(): Promise<Stored | null> {
		try {
			const res = await fetch(`/api/turf/${this.#player}?rev=${this.#rev}`);
			if (res.status !== 200) return null;
			const stored: Stored = await res.json();
			this.#rev = stored.rev;
			return stored;
		} catch {
			// No connection. It goes on as it was.
			return null;
		}
	}
}
