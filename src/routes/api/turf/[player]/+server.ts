import { error, json } from '@sveltejs/kit';
import { isPlayer } from '#lib/players.ts';
import { requirePlayer } from '#lib/server/player.ts';
import { peekBase } from '#lib/server/turf.ts';
import type { RequestHandler } from './$types';

/** Anybody's base, for looking at only. 204 if it hasn't been saved since `rev`. */
export const GET: RequestHandler = async ({ cookies, params, url }) => {
	requirePlayer(cookies);
	if (!isPlayer(params.player)) error(404, 'Not found');
	const base = await peekBase(params.player, Number(url.searchParams.get('rev')) || 0);
	return base ? json(base) : new Response(null, { status: 204 });
};
