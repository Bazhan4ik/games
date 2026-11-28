import type { Player } from '#lib/players.ts';
import type { Region } from './countries.ts';

export interface FlagsResult {
	id: string;
	player: Player;
	region: Region;
	correct: number;
	total: number;
	timeMs: number;
	/** Ended before every flag was named. */
	gaveUp: boolean;
	/** ISO timestamp. */
	at: string;
}

/** m:ss, or h:mm:ss past an hour. */
export function formatTime(ms: number) {
	const s = Math.floor(ms / 1000);
	const [h, m, sec] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
	const pad = (n: number) => String(n).padStart(2, '0');
	return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
