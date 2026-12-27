import { redirect } from '@sveltejs/kit';
import { getPlayer } from '#lib/server/player.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies }) => {
	const player = getPlayer(cookies);
	if (!player) redirect(303, '/');
	return { player };
};
