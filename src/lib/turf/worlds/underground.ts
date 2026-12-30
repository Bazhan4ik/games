import { BUILDINGS } from '../buildings.ts';
import { DIG_GROWTH, DIG_PRICE, PLOT } from '../config.ts';
import { bury, scatter, Taken, type SeamId, type Survey } from '../land.ts';
import { pick, seeded } from '../random.ts';
import type { Plot } from '../types.ts';
import type { WorldDef } from './index.ts';

/** Tiles around the elevator with nothing in them. */
const CLEAR = 3;
const middle = PLOT / 2;
/** Where the elevator comes down. */
const FOOT = { x: middle - 2, y: middle - 2 };

/** Coal, iron and copper on every plot, and one more of any of them. Diamonds are only further in. Nobody lives here. */
function survey(seed: number, plot: Plot, ring: number): Survey {
	const random = seeded(Math.imul(seed ^ 0x6a09e667, 47) ^ Math.imul(plot.x, 86028121) ^ Math.imul(plot.y, 49979693));
	const taken = new Taken();
	if (!ring) taken.add(FOOT.x, FOOT.y, BUILDINGS.elevator.size, CLEAR - 1);
	const kinds: SeamId[] = ['coal', 'iron', 'copper'];
	// Far enough apart that there's room for rails in between.
	const seams = bury(random, plot, {}, taken, 2, [...kinds, pick(random, kinds), ...(ring ? (['diamond'] as const) : [])]);
	return { name: 'Solid rock', water: [], seams, nests: [], props: [...scatter(random, plot, 'rubble', ring ? 34 : 14, taken), ...scatter(random, plot, 'crystal', ring ? 4 : 2, taken)] };
}

/** Under the crack: a hollow in the rock, full of coal, iron and copper. It only goes on for one plot in every direction. */
export const underground: WorldDef = {
	name: 'Underground',
	heart: 'elevator',
	dark: true,
	visit: 'Go underground',
	open: 'Dig this out',
	reaches: ({ x, y }) => Math.abs(x) + Math.abs(y) <= 1,
	price: (bought) => DIG_PRICE * (1 + DIG_GROWTH * bought),
	survey,
	start: (seed) => ({
		buildings: [{ type: 'elevator', ...FOOT, level: 1, hp: BUILDINGS.elevator.levels[0].hp, stock: 0, work: 0 }],
		props: survey(seed, { x: 0, y: 0 }, 0).props
	})
};
