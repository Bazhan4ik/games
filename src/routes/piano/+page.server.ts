import { redirect } from '@sveltejs/kit';
import { getPlayer } from '#lib/server/player.ts';
import { listCompositions } from '#lib/server/piano.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const player = getPlayer(cookies);
	if (!player) redirect(303, '/');
	return { player, compositions: await listCompositions() };
};
