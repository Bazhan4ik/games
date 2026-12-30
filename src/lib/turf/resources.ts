import type { WorldId } from './worlds/index.ts';

/** Add a resource: add its id here, describe it below and draw its icon in icons.ts. */
export const RESOURCE_IDS = ['coins', 'food', 'wood', 'stone', 'coal', 'water', 'clay', 'bricks', 'iron', 'steel', 'sand', 'glass', 'copper', 'parts', 'diamonds'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];
/** Everything but coins is a thing: it lies in a storage building, and gets there because somebody carries it. */
export type GoodId = Exclude<ResourceId, 'coins'>;
export const GOODS = RESOURCE_IDS.filter((id): id is GoodId => id !== 'coins');
export const isGood = (id: ResourceId): id is GoodId => id !== 'coins';

/** Amounts of some resources: a price, a load, what's in a building. */
export type Bag = Partial<Record<ResourceId, number>>;
export type Stores = Record<ResourceId, number>;

export interface ResourceDef {
	name: string;
	/** House level at which it starts to matter. Default: 1. */
	from?: number;
	/** Only found in this world, so nobody has heard of it before there's a way there. */
	found?: WorldId;
	/** What a customer takes at a time, and pays for it. Whole numbers: a coin is worth a lot here. */
	lot?: { amount: number; coins: number };
	/** Coins for buying one. How many are sold at a time depends on the market, see `Level.trade`. */
	buy?: number;
}

export const RESOURCES: Record<ResourceId, ResourceDef> = {
	coins: { name: 'Coins' },
	food: { name: 'Food', lot: { amount: 2, coins: 1 }, buy: 1 },
	wood: { name: 'Wood', lot: { amount: 3, coins: 2 }, buy: 2 },
	stone: { name: 'Stone', lot: { amount: 1, coins: 1 }, buy: 3 },
	coal: { name: 'Coal', lot: { amount: 2, coins: 3 }, buy: 4 },
	water: { name: 'Water', from: 3 },
	clay: { name: 'Clay', from: 3, lot: { amount: 1, coins: 1 }, buy: 3 },
	bricks: { name: 'Bricks', from: 3, lot: { amount: 1, coins: 6 }, buy: 15 },
	iron: { name: 'Iron', from: 4, lot: { amount: 1, coins: 2 }, buy: 6 },
	steel: { name: 'Steel', from: 4, lot: { amount: 1, coins: 10 }, buy: 25 },
	sand: { name: 'Sand', from: 5, lot: { amount: 1, coins: 1 }, buy: 3 },
	glass: { name: 'Glass', from: 5, lot: { amount: 1, coins: 6 }, buy: 15 },
	copper: { name: 'Copper', from: 6, lot: { amount: 1, coins: 4 }, buy: 12 },
	parts: { name: 'Machine parts', from: 6, lot: { amount: 1, coins: 45 } },
	diamonds: { name: 'Diamonds', from: 6, found: 'underground', lot: { amount: 1, coins: 100 } }
};

/** What can be sold. */
export const TRADED = GOODS.filter((id) => RESOURCES[id].lot);
/** Whether someone with a house of this level has heard of it. */
export const isKnown = (id: ResourceId, level: number) => (RESOURCES[id].from ?? 1) <= level;

export const emptyStores = () => Object.fromEntries(RESOURCE_IDS.map((id) => [id, 0])) as Stores;

/** What's in it, always in the same order. This is asked for all the time, so it's a plain loop. */
export function entries(bag: Bag): [ResourceId, number][] {
	const found: [ResourceId, number][] = [];
	for (const id of RESOURCE_IDS) if (bag[id]) found.push([id, bag[id]]);
	return found;
}

export const canAfford = (stores: Stores, bag: Bag) => entries(bag).every(([id, n]) => stores[id] >= n);

export function addBag(to: Bag, bag: Bag, times = 1): Bag {
	for (const [id, n] of entries(bag)) to[id] = (to[id] ?? 0) + n * times;
	return to;
}

/** Scales a bag, rounding to whole units and dropping what rounds to nothing. */
export const scaleBag = (bag: Bag, by: number): Bag =>
	Object.fromEntries(entries(bag).flatMap(([id, n]) => (Math.round(n * by) ? [[id, Math.round(n * by)]] : [])));
