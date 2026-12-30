import { getDb } from './db.ts';
import { parseSave } from '#lib/turf/save.ts';
import type { Player } from '#lib/players.ts';
import type { Save } from '#lib/turf/types.ts';

/** Each player has one base. It's saved every so often from wherever it's being played. */
interface BaseDoc {
	_id: Player;
	save: Save;
	/** Goes up with every save. A device that has missed one is behind, and can't overwrite what it hasn't seen. */
	rev: number;
	updatedAt: Date;
}

const bases = async () => (await getDb()).collection<BaseDoc>('turf');

/** Null if there's none yet, or only one that this version of the game can't go on with. */
export async function loadBase(player: Player): Promise<{ save: Save | null; rev: number }> {
	const doc = await (await bases()).findOne({ _id: player });
	return { save: doc && parseSave(doc.save), rev: doc?.rev ?? 0 };
}

/** A base for somebody else to look at, and how many seconds ago it was saved. Null if there's none, or nothing new since `rev`. */
export async function peekBase(player: Player, rev = 0): Promise<{ save: Save; rev: number; age: number } | null> {
	const doc = await (await bases()).findOne({ _id: player, rev: { $ne: rev } });
	const save = doc && parseSave(doc.save);
	return save && { save, rev: doc.rev, age: Math.max(0, (Date.now() - doc.updatedAt.getTime()) / 1000) };
}

/** Returns the new `rev`, or null if somebody else has saved since `rev`. `save` must already be validated with parseSave. */
export async function storeBase(player: Player, save: Save, rev: number): Promise<number | null> {
	const collection = await bases();
	const next = { save, rev: rev + 1, updatedAt: new Date() };
	if (rev) return (await collection.updateOne({ _id: player, rev }, { $set: next })).matchedCount ? next.rev : null;
	try {
		await collection.insertOne({ _id: player, ...next });
		return next.rev;
	} catch (err) {
		if ((err as { code?: number }).code === 11000) return null;
		throw err;
	}
}
