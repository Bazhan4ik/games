import type { BiomeId } from './biomes.ts';
import { PLOT } from './config.ts';
import { might, toughness } from './strength.ts';
import { pick, seeded } from './random.ts';
import type { Bag } from './resources.ts';
import type { Nest } from './types.ts';
import type { UnitId } from './units.ts';

/** Where enemies come from. A nest sends a party to your base again and again, until it's destroyed. */
export interface NestDef {
	name: string;
	/** Occupies size × size tiles. All of them the same, see `survey`. */
	size: number;
	/** Strength at rank 1. */
	hp: number;
	/** Who lives there, and how much of a party's budget each one takes. */
	sends: { type: UnitId; cost: number }[];
	/** Comes along with every so many parties, on top of the budget. */
	boss?: { type: UnitId; every: number };
	/** Seconds between parties. */
	every: number;
	/** How far from home it's first found, in plots. */
	from: number;
	/** At most one on a plot. */
	alone?: true;
	/** Only in these kinds of country. Default: all of them. */
	lives?: BiomeId[];
}

/** Add a nest: describe it here and draw it in render/nests.ts. New land picks it up by itself. */
export const NESTS = {
	burrow: {
		name: 'Gnome burrow',
		size: 3, hp: 1500, every: 150, from: 1, lives: ['meadow', 'woods', 'lake', 'hills'],
		sends: [{ type: 'grunt', cost: 1 }, { type: 'sneak', cost: 1.6 }]
	},
	molehill: {
		name: 'Molehill',
		size: 3, hp: 1700, every: 170, from: 1, lives: ['meadow', 'hills', 'desert', 'woods'],
		sends: [{ type: 'mole', cost: 2 }, { type: 'grunt', cost: 1 }]
	},
	yard: {
		name: 'Barrow yard',
		size: 3, hp: 2200, every: 190, from: 1, lives: ['hills', 'meadow', 'desert'],
		sends: [{ type: 'barrow', cost: 3 }, { type: 'grunt', cost: 1 }]
	},
	mast: {
		name: 'Balloon mast',
		size: 3, hp: 2000, every: 180, from: 2,
		sends: [{ type: 'balloon', cost: 2.6 }, { type: 'sneak', cost: 1.6 }]
	},
	court: {
		name: 'King’s court',
		size: 3, hp: 6000, every: 220, from: 3, alone: true,
		sends: [{ type: 'grunt', cost: 1 }, { type: 'barrow', cost: 3 }],
		boss: { type: 'king', every: 3 }
	},
	den: {
		name: 'Wolf den',
		size: 3, hp: 1600, every: 160, from: 1, lives: ['woods', 'snow', 'hills'],
		sends: [{ type: 'wolf', cost: 1.2 }, { type: 'bear', cost: 3.4 }]
	},
	rookery: {
		name: 'Rookery',
		size: 3, hp: 1400, every: 150, from: 1, lives: ['woods', 'meadow', 'lake'],
		sends: [{ type: 'crow', cost: 1 }]
	},
	pool: {
		name: 'Slime pool',
		size: 3, hp: 1700, every: 170, from: 1, lives: ['lake', 'meadow'],
		sends: [{ type: 'slime', cost: 2 }, { type: 'blob', cost: 0.7 }]
	},
	cave: {
		name: 'Troll cave',
		size: 3, hp: 2400, every: 200, from: 2, lives: ['hills', 'snow'],
		sends: [{ type: 'troll', cost: 3.4 }, { type: 'wolf', cost: 1.2 }]
	},
	graveyard: {
		name: 'Old graveyard',
		size: 3, hp: 2000, every: 180, from: 2,
		sends: [{ type: 'ghost', cost: 1.8 }, { type: 'crow', cost: 1 }]
	}
} satisfies Record<string, NestDef>;

export type NestId = keyof typeof NESTS;
export const NEST_IDS = Object.keys(NESTS) as NestId[];
export const nestDef = (id: NestId): NestDef => NESTS[id];

/** A nest that's left alone gains a rank every this many seconds, a few times, and after that more and more slowly. */
export const GROWS_EVERY = 1200;
export const GROWS_BY = 3;
const AGES = 14400;
/** Seconds between opening a plot and the first visit. */
export const FIRST_PARTY = 180;
/** No more than this out and about from one nest. */
export const MOST_OUT = 14;
/** Nor than this altogether, however much land there is. */
export const MOST_ABOUT = 160;

export const rankOf = (n: Nest) => n.rank + Math.min(GROWS_BY, Math.floor(n.age / GROWS_EVERY)) + Math.floor(Math.log2(1 + n.age / AGES));
export const nestHp = (n: Nest) => Math.round(nestDef(n.type).hp * 0.6 * (1 + rankOf(n) * 0.4) * toughness(rankOf(n)) ** 0.7);
/** What's in it for whoever destroys it, apart from what it stole. */
export const insideOf = (n: Nest): Bag => ({ coins: Math.round(nestDef(n.type).hp / 150 * rankOf(n) * might(rankOf(n))) });
export const middleOfNest = (n: Nest) => ({ x: n.x + nestDef(n.type).size / 2, y: n.y + nestDef(n.type).size / 2 });
export const isOnPlot = (n: Nest, p: { x: number; y: number }) => Math.floor(n.x / PLOT) === p.x && Math.floor(n.y / PLOT) === p.y;

/** Who comes next. */
export function party(seed: number, n: Nest): UnitId[] {
	const { sends, boss } = nestDef(n.type);
	const random = seeded(seed + n.id * 7919 + n.sent * 104729);
	const cheapest = sends.reduce((a, b) => (a.cost < b.cost ? a : b));
	const types: UnitId[] = [];
	let budget = 0.5 + rankOf(n) * 1.5;
	// Something typical of the nest first, then whatever still fits.
	let next: (typeof sends)[number] | undefined = budget >= sends[0].cost ? sends[0] : cheapest;
	while (next) {
		types.push(next.type);
		budget -= next.cost;
		const fits = sends.filter((s) => s.cost <= budget);
		next = fits.length ? pick(random, fits) : undefined;
	}
	if (boss && (n.sent + 1) % boss.every === 0) types.push(boss.type);
	return types;
}
