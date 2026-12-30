import { seeded, pick, spread } from './random.ts';
import type { SeamId } from './land.ts';
import type { Plot } from './types.ts';
import type { UnitId } from './units.ts';

/** A kind of country. What's in it decides what can be made there, and who comes out of it. */
export interface BiomeDef {
	name: string;
	/** Trees and boulders on a plot. */
	trees: number;
	rocks: number;
	/** How well things grow in the open: 1 is as they should. */
	fertile: number;
	/** What's in the ground of a plot, on average: 1.5 is one or two. */
	ground: Partial<Record<SeamId, number>>;
	/** There's a pond on every plot. */
	pond?: true;
	/** Who comes out of it when they're after you, and how much of a raid's budget each of them takes. */
	raiders: { type: UnitId; cost: number }[];
	/** How often it turns up, among those that can be anywhere. */
	common?: number;
}

/** Add a kind of country: an entry here, and a look in render/grounds/home.ts. */
export const BIOMES = {
	meadow: {
		name: 'Meadow',
		trees: 12, rocks: 6, fertile: 1, common: 3,
		ground: { coal: 0.6, clay: 0.8 },
		raiders: [{ type: 'grunt', cost: 1 }, { type: 'sneak', cost: 1.6 }, { type: 'crow', cost: 1 }]
	},
	woods: {
		name: 'Woods',
		trees: 44, rocks: 5, fertile: 1, common: 4,
		ground: { coal: 0.8, clay: 0.5 },
		raiders: [{ type: 'wolf', cost: 1.2 }, { type: 'grunt', cost: 1 }, { type: 'bear', cost: 3.4 }]
	},
	hills: {
		name: 'Hills',
		trees: 9, rocks: 24, fertile: 0.8, common: 2.5,
		ground: { iron: 1.7, coal: 1.2 },
		raiders: [{ type: 'barrow', cost: 3 }, { type: 'mole', cost: 2 }, { type: 'grunt', cost: 1 }, { type: 'troll', cost: 3.4 }]
	},
	lake: {
		name: 'Lakeside',
		trees: 9, rocks: 5, fertile: 1, common: 2.5, pond: true,
		ground: { sand: 1.4, spring: 1, clay: 1 },
		raiders: [{ type: 'slime', cost: 2 }, { type: 'blob', cost: 0.7 }, { type: 'crow', cost: 1 }]
	},
	snow: {
		name: 'Snow',
		trees: 20, rocks: 12, fertile: 0.3,
		ground: { iron: 0.8, coal: 0.7, spring: 1, copper: 0.9 },
		raiders: [{ type: 'wolf', cost: 1.2 }, { type: 'troll', cost: 3.4 }, { type: 'ghost', cost: 1.8 }]
	},
	desert: {
		name: 'Desert',
		trees: 7, rocks: 12, fertile: 0.3,
		ground: { sand: 1.8, copper: 0.9, iron: 0.4 },
		raiders: [{ type: 'mole', cost: 2 }, { type: 'balloon', cost: 2.6 }, { type: 'sneak', cost: 1.6 }]
	}
} satisfies Record<string, BiomeDef>;

export type BiomeId = keyof typeof BIOMES;
export const BIOME_IDS = Object.keys(BIOMES) as BiomeId[];
export const biomeDef = (id: BiomeId): BiomeDef => BIOMES[id];

/** Steps from home before it can snow, or be a desert. */
const FAR = 3;
/** Regions are about this many plots across. */
const REGION = 2;
const WAYS: Plot[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

/** What has to be somewhere in every game, wherever that is this time: hills and a lake next to home, and which way it gets cold. */
function layout(seed: number) {
	const random = seeded(Math.imul(seed ^ 0x1f83d9ab, 53));
	const first = Math.floor(random() * 4);
	const second = (first + 1 + Math.floor(random() * 3)) % 4;
	const cold = random() * Math.PI * 2;
	return { hills: WAYS[first], lake: WAYS[second], cold: { x: Math.cos(cold), y: Math.sin(cold) } };
}

const known = new Map<string, BiomeId>();

/** What kind of country a plot is in. The map is different in every game, and goes on forever. */
export function biomeOf(seed: number, plot: Plot): BiomeId {
	const key = `${seed}:${plot.x},${plot.y}`;
	let biome = known.get(key);
	if (!biome) {
		if (known.size > 5000) known.clear();
		known.set(key, (biome = workOut(seed, plot)));
	}
	return biome;
}

function workOut(seed: number, { x, y }: Plot): BiomeId {
	const ring = Math.abs(x) + Math.abs(y);
	if (!ring) return 'meadow';
	const { hills, lake, cold } = layout(seed);
	const beside = (way: Plot) => [1, 2].some((n) => x === way.x * n && y === way.y * n);
	if (beside(hills)) return 'hills';
	if (beside(lake)) return 'lake';

	const own = (px: number, py: number, salt: number) => seeded(Math.imul(seed ^ salt, 59) ^ Math.imul(px, 73856093) ^ Math.imul(py, 19349663));
	const chill = x * cold.x + y * cold.y + (own(x, y, 0x5be0cd19)() - 0.5) * 1.3;
	if (ring >= FAR && chill >= FAR - 0.5) return 'snow';
	if (ring >= FAR && chill <= 0.5 - FAR) return 'desert';

	// Everything else goes with the closest of a lot of points that are scattered about: that makes regions with crooked borders.
	const anywhere = BIOME_IDS.filter((id) => biomeDef(id).common);
	let best = { far: Infinity, biome: 'meadow' as BiomeId };
	const [cx, cy] = [Math.floor(x / REGION), Math.floor(y / REGION)];
	for (let gy = cy - 1; gy <= cy + 1; gy++) for (let gx = cx - 1; gx <= cx + 1; gx++) {
		const random = own(gx, gy, 0x9b05688c);
		const at = { x: (gx + random()) * REGION, y: (gy + random()) * REGION };
		const far = Math.hypot(at.x - x, at.y - y);
		if (far < best.far) best = { far, biome: spread(random, anywhere, (id) => biomeDef(id).common!) };
	}
	return best.biome;
}

/** The tiles of the pond on a plot, counted from the plot's top corner. */
export function pondOn(seed: number, plot: Plot): { x: number; y: number }[] {
	const random = seeded(Math.imul(seed ^ 0x510e527f, 61) ^ Math.imul(plot.x, 15485863) ^ Math.imul(plot.y, 32452843));
	const [cx, cy, r] = [6 + random() * 4, 6 + random() * 4, 3.1 + random() * 1.3];
	const waves = [2, 3, 5].map((n) => ({ n, much: (random() - 0.5) * (0.7 / Math.sqrt(n)), turn: random() * 7 }));
	const tiles: { x: number; y: number }[] = [];
	for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) {
		const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
		const a = Math.atan2(dy, dx);
		if (Math.hypot(dx, dy) < r * (1 + waves.reduce((sum, w) => sum + w.much * Math.sin(a * w.n + w.turn), 0))) tiles.push({ x, y });
	}
	return tiles;
}

/** One of those who come from here, that's not more than what's left. */
export const raiderFrom = (random: () => number, biome: BiomeId, left: number) => {
	const { raiders } = biomeDef(biome);
	const fits = raiders.filter((r) => r.cost <= left);
	return fits.length ? pick(random, fits) : undefined;
};
