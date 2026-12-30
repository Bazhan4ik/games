import { redirect } from '@sveltejs/kit';
import { getPlayer } from '#lib/server/player.ts';
import { loadBase } from '#lib/server/turf.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const player = getPlayer(cookies);
	if (!player) redirect(303, '/');
	return { player, base: await loadBase(player) };
};
