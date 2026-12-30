import { error, json } from '@sveltejs/kit';
import { requirePlayer } from '#lib/server/player.ts';
import { storeBase } from '#lib/server/turf.ts';
import { parseSave } from '#lib/turf/save.ts';
import type { RequestHandler } from './$types';

/** Saves the player's base. 409 if it has been played somewhere else in the meantime. */
export const PUT: RequestHandler = async ({ cookies, request }) => {
	const player = requirePlayer(cookies);
	const { save, rev } = await request.json().catch(() => ({}));
	const parsed = parseSave(save);
	if (!parsed || !Number.isInteger(rev) || rev < 0) error(400, 'Invalid base');
	const next = await storeBase(player, parsed, rev);
	if (next === null) error(409, 'Played somewhere else');
	return json({ rev: next });
};
