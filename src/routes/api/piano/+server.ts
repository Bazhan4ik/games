import { error, json } from '@sveltejs/kit';
import { requirePlayer } from '#lib/server/player.ts';
import { createComposition } from '#lib/server/piano.ts';
import { parseComposition } from '#lib/piano/composition.ts';
import type { RequestHandler } from './$types';

/** Saves a new composition; responds with its id. */
export const POST: RequestHandler = async ({ cookies, request }) => {
	const player = requirePlayer(cookies);
	const { composition } = await request.json().catch(() => ({}));
	const parsed = parseComposition(composition);
	if (!parsed) error(400, 'Invalid composition');
	return json({ id: await createComposition(player, parsed) }, { status: 201 });
};
