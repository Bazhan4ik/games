import { BUILDINGS } from '../buildings.ts';
import { DIG_GROWTH, DIG_PRICE, PLOT } from '../config.ts';
import { meets, scatter, SEAMS, type SeamId, type Survey } from '../land.ts';
import { pick, seeded } from '../random.ts';
import type { Plot, Seam } from '../types.ts';
import type { WorldDef } from './index.ts';

/** Tiles around the elevator with nothing in them. */
const CLEAR = 4;
const middle = PLOT / 2;
/** Where the elevator comes down. */
const FOOT = { x: middle - 2, y: middle - 2 };

/** Coal, iron and copper on every plot, and one more of any of them. Nobody lives here. */
function survey(seed: number, plot: Plot, ring: number): Survey {
	const random = seeded(Math.imul(seed ^ 0x6a09e667, 47) ^ Math.imul(plot.x, 86028121) ^ Math.imul(plot.y, 49979693));
	const taken = new Set<string>();
	const take = (x: number, y: number, size: number) => {
		for (let ty = y; ty < y + size; ty++) for (let tx = x; tx < x + size; tx++) taken.add(`${tx},${ty}`);
	};
	const { size: foot } = BUILDINGS.elevator;
	if (!ring) take(FOOT.x - CLEAR + 1, FOOT.y - CLEAR + 1, foot + CLEAR * 2 - 2);

	const seams: Seam[] = [];
	const kinds: SeamId[] = ['coal', 'iron', 'copper'];
	const { size } = SEAMS.coal;
	for (const seam of [...kinds, pick(random, kinds)]) {
		for (let tries = 0; tries < 80; tries++) {
			const at = () => 1 + Math.floor(random() * (PLOT - size - 1));
			const spot = { x: plot.x * PLOT + at(), y: plot.y * PLOT + at() };
			// Far enough apart that people can get by with a barrow.
			if (seams.some((s) => meets(spot, size, s, size, 2)) || (!ring && meets(spot, size, FOOT, foot, 2))) continue;
			seams.push({ seam, ...spot });
			break;
		}
	}
	for (const s of seams) take(s.x, s.y, size);
	return { name: 'Solid rock', seams, nests: [], props: [...scatter(random, plot, 'rubble', ring ? 34 : 14, taken), ...scatter(random, plot, 'crystal', ring ? 4 : 2, taken)] };
}

/** Under the crack: a hollow in the rock, full of coal, iron and copper. It only goes on for one plot in every direction. */
export const underground: WorldDef = {
	name: 'Underground',
	heart: 'elevator',
	visit: 'Go underground',
	open: 'Dig this out',
	reaches: ({ x, y }) => Math.abs(x) + Math.abs(y) <= 1,
	price: (bought) => DIG_PRICE * (1 + DIG_GROWTH * bought),
	survey,
	start: (seed) => ({
		buildings: [{ type: 'elevator', ...FOOT, level: 5, hp: BUILDINGS.elevator.levels[5].hp, stock: 0, work: 0 }],
		props: survey(seed, { x: 0, y: 0 }, 0).props
	})
};
