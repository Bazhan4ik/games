import { getDb } from './db.ts';
import { countriesIn, type Region } from '#lib/flags/countries.ts';
import type { Player } from '#lib/players.ts';
import type { FlagsResult } from '#lib/flags/types.ts';

/** One finished (or given-up) game. Never deleted. */
interface ResultDoc {
	player: Player;
	region: Region;
	correct: number;
	total: number;
	timeMs: number;
	gaveUp: boolean;
	createdAt: Date;
}

const RECENT = 30;
/** Longest game we'll store, so a forgotten tab doesn't record a nonsense time. */
const MAX_TIME_MS = 24 * 60 * 60 * 1000;

const results = async () => (await getDb()).collection<ResultDoc>('flags');

export async function recentResults(): Promise<FlagsResult[]> {
	const docs = await (await results()).find().sort({ createdAt: -1 }).limit(RECENT).toArray();
	return docs.map((d) => ({
		id: d._id.toHexString(),
		player: d.player,
		region: d.region,
		correct: d.correct,
		total: d.total,
		timeMs: d.timeMs,
		gaveUp: d.gaveUp,
		at: d.createdAt.toISOString()
	}));
}

export type SaveResult = { ok: true } | { ok: false; error: string };

/** The game runs in the browser; the server only checks that the numbers are possible. */
export async function saveResult(player: Player, region: Region, correct: number, timeMs: number): Promise<SaveResult> {
	const total = countriesIn(region).length;
	if (!Number.isInteger(correct) || correct < 0 || correct > total) return { ok: false, error: 'Invalid score' };
	if (!Number.isInteger(timeMs) || timeMs <= 0 || timeMs > MAX_TIME_MS) return { ok: false, error: 'Invalid time' };

	await (await results()).insertOne({
		player,
		region,
		correct,
		total,
		timeMs,
		gaveUp: correct < total,
		createdAt: new Date()
	});
	return { ok: true };
}
