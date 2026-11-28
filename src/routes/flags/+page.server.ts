import { fail, redirect } from '@sveltejs/kit';
import { getPlayer, requirePlayer } from '#lib/server/player.ts';
import { recentResults, saveResult } from '#lib/server/flags.ts';
import { isRegion } from '#lib/flags/countries.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const player = getPlayer(cookies);
	if (!player) redirect(303, '/');
	return { player, results: await recentResults() };
};

export const actions: Actions = {
	finish: async ({ cookies, request }) => {
		const player = requirePlayer(cookies);
		const form = await request.formData();
		const region = form.get('region');
		if (!isRegion(region)) return fail(400, { error: 'Unknown region' });
		const result = await saveResult(player, region, Number(form.get('correct')), Number(form.get('timeMs')));
		if (!result.ok) return fail(400, { error: result.error });
	}
};
