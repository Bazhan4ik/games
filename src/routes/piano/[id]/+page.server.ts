import { error, redirect } from '@sveltejs/kit';
import { getPlayer } from '#lib/server/player.ts';
import { getComposition } from '#lib/server/piano.ts';
import { emptyComposition } from '#lib/piano/composition.ts';
import type { PageServerLoad } from './$types';

/** `/piano/new` opens an empty, unsaved composition; its first save gives it an id. */
export const load: PageServerLoad = async ({ cookies, params }) => {
	const player = getPlayer(cookies);
	if (!player) redirect(303, '/');
	if (params.id === 'new') return { player, id: null, composition: emptyComposition() };

	const composition = await getComposition(params.id);
	if (!composition) error(404, 'Composition not found');
	return { player, id: params.id, composition };
};
