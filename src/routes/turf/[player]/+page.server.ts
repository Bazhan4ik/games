import { error, redirect } from '@sveltejs/kit';
import { isPlayer } from '#lib/players.ts';
import { getPlayer } from '#lib/server/player.ts';
import { peekBase } from '#lib/server/turf.ts';
import type { PageServerLoad } from './$types';

/** The other player's base, to look at. */
export const load: PageServerLoad = async ({ cookies, params }) => {
	const player = getPlayer(cookies);
	if (!player) redirect(303, '/');
	if (!isPlayer(params.player)) error(404, 'Not found');
	if (params.player === player) redirect(303, '/turf');
	return { player: params.player, base: await peekBase(params.player) };
};
