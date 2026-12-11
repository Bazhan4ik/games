import { ObjectId } from 'mongodb';
import { getDb } from './db.ts';
import { parseComposition } from '#lib/piano/composition.ts';
import type { Player } from '#lib/players.ts';
import type { Composition, CompositionSummary } from '#lib/piano/types.ts';

/** A saved composition: its fields stored flat, plus who made it and when. Never deleted. */
interface CompositionDoc extends Composition {
	player: Player;
	createdAt: Date;
	updatedAt: Date;
}

const compositions = async () => (await getDb()).collection<CompositionDoc>('compositions');

const toObjectId = (id: string) => (/^[0-9a-f]{24}$/.test(id) ? new ObjectId(id) : null);

export async function listCompositions(): Promise<CompositionSummary[]> {
	const docs = await (await compositions())
		.find({}, { projection: { title: 1, player: 1, updatedAt: 1 } })
		.sort({ updatedAt: -1 })
		.toArray();
	return docs.map((d) => ({ id: d._id.toHexString(), title: d.title, player: d.player, updatedAt: d.updatedAt.toISOString() }));
}

export async function getComposition(id: string): Promise<Composition | null> {
	const _id = toObjectId(id);
	if (!_id) return null;
	const doc = await (await compositions()).findOne({ _id });
	return doc && parseComposition(doc);
}

/** Returns the new id. `composition` must already be validated with parseComposition. */
export async function createComposition(player: Player, composition: Composition): Promise<string> {
	const now = new Date();
	const { insertedId } = await (await compositions()).insertOne({ ...composition, player, createdAt: now, updatedAt: now });
	return insertedId.toHexString();
}

/** False if there's no composition with that id. */
export async function updateComposition(id: string, composition: Composition): Promise<boolean> {
	const _id = toObjectId(id);
	if (!_id) return false;
	const { matchedCount } = await (await compositions()).updateOne({ _id }, { $set: { ...composition, updatedAt: new Date() } });
	return matchedCount === 1;
}
