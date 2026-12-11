import { error } from '@sveltejs/kit';
import { requirePlayer } from '#lib/server/player.ts';
import { updateComposition } from '#lib/server/piano.ts';
import { parseComposition } from '#lib/piano/composition.ts';
import type { RequestHandler } from './$types';

/** Overwrites a saved composition. */
export const PUT: RequestHandler = async ({ cookies, params, request }) => {
	requirePlayer(cookies);
	const { composition } = await request.json().catch(() => ({}));
	const parsed = parseComposition(composition);
	if (!parsed) error(400, 'Invalid composition');
	if (!(await updateComposition(params.id, parsed))) error(404, 'Composition not found');
	return new Response(null, { status: 204 });
};
