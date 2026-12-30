import { biomeDef, biomeOf, pondOn } from '../biomes.ts';
import { BUILDINGS } from '../buildings.ts';
import { LAND_DISTANCE, LAND_GROWTH, LAND_PRICE, PLOT } from '../config.ts';
import { bury, makeRoom, samePlot, scatter, SEAMS, Taken, type Survey } from '../land.ts';
import { NEST_IDS, nestDef } from '../nests.ts';
import { pick, seeded } from '../random.ts';
import type { Plot } from '../types.ts';
import type { WorldDef } from './index.ts';

const HOME: Plot = { x: 0, y: 0 };
const middle = PLOT / 2;
const HOUSE = { x: middle - 2, y: middle - 2 };

/** All plots two steps from the first: one of these always has a crack, and the rest of the world now and then. */
const SECOND_RING: Plot[] = [{ x: 2, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 2 }, { x: -1, y: 1 }, { x: -2, y: 0 }, { x: -1, y: -1 }, { x: 0, y: -2 }, { x: 1, y: -1 }];
const CRACKS = 0.1;

function survey(seed: number, plot: Plot, ring: number): Survey {
	const random = seeded(Math.imul(seed ^ 0x9e3779b9, 31) ^ Math.imul(plot.x, 73856093) ^ Math.imul(plot.y, 19349663));
	const taken = new Taken();
	const biome = biomeOf(seed, plot);
	const { name, trees, rocks, ground, pond } = biomeDef(biome);

	const water = pond ? pondOn(seed, plot).map((t) => ({ x: plot.x * PLOT + t.x, y: plot.y * PLOT + t.y })) : [];
	for (const t of water) taken.add(t.x, t.y);
	const cracked = ring >= 2 && !pond && (random() < CRACKS || samePlot(plot, crackNear(seed)));
	const crack = cracked ? makeRoom(random, plot, SEAMS.crack.size, taken) : null;
	const seams = [...(crack ? [{ seam: 'crack' as const, ...crack }] : []), ...bury(random, plot, ground, taken, 1, pond ? ['spring', 'sand', 'clay'] : biome === 'hills' ? ['iron', 'coal'] : [])];

	const nests: Survey['nests'] = [];
	const wanted = ring < 2 ? (random() < 0.7 ? 1 : 0) : ring < 4 ? 1 + Math.floor(random() * 2) : 2 + Math.floor(random() * 2);
	const around = NEST_IDS.filter((id) => nestDef(id).from <= ring && (nestDef(id).lives?.includes(biome) ?? true));
	for (let i = 0; i < wanted; i++) {
		const type = pick(random, around.filter((id) => !nestDef(id).alone || !nests.some((n) => n.type === id)));
		const { size } = nestDef(type);
		const at = makeRoom(random, plot, size, taken, 2);
		if (!at) continue;
		nests.push({ type, ...at, rank: ring });
		// Bare earth around it, so there's a way out.
		taken.add(at.x, at.y, size, 1);
	}
	return { name, biome, water, seams, nests, props: [...scatter(random, plot, 'tree', trees, taken), ...scatter(random, plot, 'rock', rocks, taken)] };
}

/** Where the one is that's always there. Not on a lake: there's no room between the water and the rest. */
const crackNear = (seed: number) => {
	const dry = SECOND_RING.filter((p) => !biomeDef(biomeOf(seed, p)).pond);
	return dry[seed % dry.length];
};

/** Your own plot: room around the House, a few trees, and some coal that can be dug up by hand. */
function first(seed: number): Survey {
	const random = seeded(seed);
	const taken = new Taken();
	taken.add(HOUSE.x - 3, HOUSE.y - 3, 9);
	const seams = bury(random, HOME, {}, taken, 0, ['coal']);
	return { name: 'Home', biome: 'meadow', water: [], seams, nests: [], props: [...scatter(random, HOME, 'tree', 20, taken), ...scatter(random, HOME, 'rock', 8, taken)] };
}

/** Where it all begins: a shack on a meadow, and woods, hills and lakes as far as you can see. */
export const home: WorldDef = {
	name: 'Home',
	heart: 'house',
	alive: true,
	visit: 'Go home',
	open: 'Open up this land',
	price: (bought, ring) => LAND_PRICE * (1 + LAND_GROWTH * bought) ** 2 * (1 + LAND_DISTANCE * (ring - 1)),
	survey: (seed, plot, ring) => (ring ? survey(seed, plot, ring) : first(seed)),
	start: (seed) => ({
		// Enough for a vegetable patch, a chopping block and an honesty box. The rest has to be earned.
		buildings: [{ type: 'house', ...HOUSE, level: 1, hp: BUILDINGS.house.levels[0].hp, stock: 0, work: 0, goods: { food: 8, wood: 16, stone: 4 } }],
		props: first(seed).props
	})
};
