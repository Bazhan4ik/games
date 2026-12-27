import { BUILDINGS } from '../buildings.ts';
import { LAND_DISTANCE, LAND_GROWTH, LAND_PRICE, PLOT } from '../config.ts';
import { meets, samePlot, scatter, SEAMS, seamSize, type SeamId, type Survey } from '../land.ts';
import { NEST_IDS, nestDef } from '../nests.ts';
import { pick, seeded } from '../random.ts';
import type { Plot, Seam, Vec } from '../types.ts';
import type { WorldDef } from './index.ts';

/** Kinds of land, by how many trees and boulders are on it. */
const KINDS = {
	woodland: { name: 'Woodland', trees: 46, rocks: 6 },
	rocky: { name: 'Rocky ground', trees: 12, rocks: 26 },
	meadow: { name: 'Open meadow', trees: 14, rocks: 8 },
	grove: { name: 'Old orchard', trees: 30, rocks: 14 }
};
export type LandKind = keyof typeof KINDS;

function survey(seed: number, plot: Plot, ring: number): Survey {
	const random = seeded(Math.imul(seed ^ 0x9e3779b9, 31) ^ Math.imul(plot.x, 73856093) ^ Math.imul(plot.y, 19349663));
	const kind = KINDS[pick(random, Object.keys(KINDS) as LandKind[])];
	const taken = new Set<string>();

	const nests: Survey['nests'] = [];
	const wanted = ring < 2 ? 1 : ring < 4 ? 1 + Math.floor(random() * 2) : 2 + Math.floor(random() * 2);
	const around = NEST_IDS.filter((id) => !nestDef(id).wild && nestDef(id).from <= ring);
	for (let tries = 0; nests.length < wanted && tries < 40; tries++) {
		const type = pick(random, around);
		if (nestDef(type).alone && nests.some((n) => n.type === type)) continue;
		const { size } = nestDef(type);
		const at = () => 2 + Math.floor(random() * (PLOT - size - 3));
		const [x, y] = [plot.x * PLOT + at(), plot.y * PLOT + at()];
		if (nests.some((n) => Math.abs(n.x - x) < size + 3 && Math.abs(n.y - y) < size + 3)) continue;
		nests.push({ type, x, y, rank: ring });
		// Bare earth around it, so there's a way out.
		for (let ty = y - 1; ty <= y + size; ty++) for (let tx = x - 1; tx <= x + size; tx++) taken.add(`${tx},${ty}`);
	}

	const props = [...scatter(random, plot, 'tree', kind.trees, taken), ...scatter(random, plot, 'rock', kind.rocks, taken)];
	if (random() < 0.4) props.push(...scatter(random, plot, 'statue', 1, taken));
	moveIn(seed, plot, ring, nests);
	const seams = seamsOn(seed, plot, props, nests);
	return { name: kind.name, props, nests, seams: [...seams, ...crackOn(seed, plot, ring, { props, nests, seams })] };
}

/**
 * Half of the nests aren't the gnomes' any more. This has its own chance, and leaves everything where it was: where
 * coal and iron lie depends on it, and there are mines on that already.
 */
function moveIn(seed: number, plot: Plot, ring: number, nests: Survey['nests']) {
	const random = seeded(Math.imul(seed ^ 0x2f6b3c1d, 41) ^ Math.imul(plot.x, 49979687) ^ Math.imul(plot.y, 67867967));
	const wild = NEST_IDS.filter((id) => nestDef(id).wild && nestDef(id).from <= ring);
	for (const n of nests) if (random() < 0.5 && !nestDef(n.type).alone) n.type = pick(random, wild);
}

/**
 * Coal or iron on every plot, and now and then both. Which one changes from one column of plots to the next, so
 * that both can always be found right next to where you start. It has its own chance, apart from the rest of the
 * plot: land that was opened before there was any coal has it too.
 */
function seamsOn(seed: number, plot: Plot, props: Survey['props'], nests: Survey['nests']): Seam[] {
	const random = seeded(Math.imul(seed ^ 0x51ed270b, 37) ^ Math.imul(plot.x, 83492791) ^ Math.imul(plot.y, 29475827));
	const kinds: SeamId[] = (plot.x + (seed % 2)) % 2 ? ['coal', 'iron'] : ['iron', 'coal'];
	const seams: Seam[] = [];
	const { size } = SEAMS.coal;
	for (const seam of random() < 0.3 ? kinds : kinds.slice(0, 1)) {
		let best: { at: Vec; inTheWay: number } | null = null;
		for (let tries = 0; tries < 30; tries++) {
			const at = { x: plot.x * PLOT + 1 + Math.floor(random() * (PLOT - size - 1)), y: plot.y * PLOT + 1 + Math.floor(random() * (PLOT - size - 1)) };
			if (nests.some((n) => meets(at, size, n, nestDef(n.type).size, 1)) || seams.some((s) => meets(at, size, s, size, 1))) continue;
			// Where the fewest trees and boulders have to go first.
			const inTheWay = props.filter((p) => meets(at, size, p, 1, 0)).length;
			if (!best || inTheWay < best.inTheWay) best = { at, inTheWay };
		}
		if (best) seams.push({ seam, ...best.at });
	}
	return seams;
}

/** All plots two steps from the first. */
const SECOND_RING: Plot[] = [{ x: 2, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 2 }, { x: -1, y: 1 }, { x: -2, y: 0 }, { x: -1, y: -1 }, { x: 0, y: -2 }, { x: 1, y: -1 }];
const CRACKS = 0.12;

/**
 * Here and there the ground has split open, and there's a way down. Never right next to where you start, but always
 * on one of the plots after that. With a chance of its own, for the same reason.
 */
function crackOn(seed: number, plot: Plot, ring: number, { props, nests, seams }: Omit<Survey, 'name'>): Seam[] {
	const random = seeded(Math.imul(seed ^ 0x3c6ef372, 43) ^ Math.imul(plot.x, 15485863) ^ Math.imul(plot.y, 32452843));
	if (ring < 2 || (random() >= CRACKS && !samePlot(plot, SECOND_RING[seed % SECOND_RING.length]))) return [];
	const { size } = SEAMS.crack;
	// With room around it, if there's any.
	for (const gap of [1, 0]) {
		let best: { at: Vec; inTheWay: number } | null = null;
		for (let y = 1; y < PLOT - size; y++) for (let x = 1; x < PLOT - size; x++) {
			const at = { x: plot.x * PLOT + x, y: plot.y * PLOT + y };
			if (nests.some((n) => meets(at, size, n, nestDef(n.type).size, gap)) || seams.some((s) => meets(at, size, s, seamSize(s), gap))) continue;
			const inTheWay = props.filter((p) => meets(at, size, p, 1, 0)).length + random();
			if (!best || inTheWay < best.inTheWay) best = { at, inTheWay };
		}
		if (best) return [{ seam: 'crack', ...best.at }];
	}
	return [];
}

/** Where it all begins: grass, trees and other people's garden gnomes, as far as you can see. */
export const home: WorldDef = {
	name: 'Home',
	heart: 'house',
	alive: true,
	visit: 'Go home',
	open: 'Open up this land',
	price: (bought, ring) => LAND_PRICE * (1 + LAND_GROWTH * bought) ** 2 * (1 + LAND_DISTANCE * (ring - 1)),
	survey: (seed, plot, ring) => (ring ? survey(seed, plot, ring) : { name: 'Home', props: [], nests: [], seams: [] }),
	/** A shack in the middle, some trees and a few boulders. */
	start(seed) {
		const random = seeded(seed);
		const plot = { x: 0, y: 0 };
		const middle = PLOT / 2;
		// Room to build around the House.
		const taken = new Set<string>();
		for (let y = middle - 5; y < middle + 4; y++) for (let x = middle - 5; x < middle + 4; x++) taken.add(`${x},${y}`);
		return {
			buildings: [{ type: 'house', x: middle - 2, y: middle - 2, level: 1, hp: BUILDINGS.house.levels[1].hp, stock: 0, work: 0 }],
			props: [
				...scatter(random, plot, 'tree', 18, taken),
				...scatter(random, plot, 'rock', 8, taken),
				// One garden gnome came with the place. The others live just past the hedge.
				{ type: 'statue', x: middle + 2, y: middle + 2, variant: 0, loot: { hats: 1 }, was: 'grunt' }
			]
		};
	}
};
