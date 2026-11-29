import { error } from '@sveltejs/kit';
import { requirePlayer } from '#lib/server/player.ts';
import { setDrawing } from '#lib/server/pictionary.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, request }) => {
	const player = requirePlayer(cookies);
	const { drawing } = await request.json().catch(() => ({}));
	if (typeof drawing !== 'boolean') error(400, 'Bad request');
	await setDrawing(player, drawing);
	return new Response(null, { status: 204 });
};
