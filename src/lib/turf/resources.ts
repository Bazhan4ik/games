import type { WorldId } from './worlds/index.ts';

/** Add a resource: add its id here, describe it below and draw its icon in icons.ts. */
export const RESOURCE_IDS = ['coins', 'food', 'wood', 'stone', 'gems', 'hats', 'coal', 'iron', 'copper', 'steel'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

/** Amounts of some resources: a price, a reward, a load of loot. */
export type Bag = Partial<Record<ResourceId, number>>;
export type Stores = Record<ResourceId, number>;

export interface ResourceDef {
	name: string;
	/** Stored in the House and in storage, so there's a limit. */
	capped: boolean;
	/** Too heavy to be everywhere at once: every storage building has its own, and people carry it in and out. */
	hauled?: true;
	/** House level at which it starts to matter. Default: 1. */
	from?: number;
	/** Only found in this world, so nobody has heard of it before there's a way there. */
	found?: WorldId;
	/** What a customer takes at a time, and pays for it. Whole numbers: a coin is worth a lot here. */
	lot?: { amount: number; coins: number };
	/** Coins for buying one. */
	buy?: number;
}

export const RESOURCES: Record<ResourceId, ResourceDef> = {
	coins: { name: 'Coins', capped: false },
	food: { name: 'Food', capped: true, lot: { amount: 2, coins: 1 }, buy: 1 },
	wood: { name: 'Wood', capped: true, lot: { amount: 3, coins: 2 }, buy: 2 },
	stone: { name: 'Stone', capped: true, lot: { amount: 1, coins: 1 }, buy: 3 },
	gems: { name: 'Gems', capped: false, from: 2 },
	hats: { name: 'Gnome hats', capped: false, lot: { amount: 1, coins: 3 } },
	coal: { name: 'Coal', capped: true, hauled: true, from: 4 },
	iron: { name: 'Iron', capped: true, hauled: true, from: 4 },
	copper: { name: 'Copper', capped: true, hauled: true, from: 5, found: 'underground', lot: { amount: 1, coins: 4 } },
	steel: { name: 'Steel', capped: true, hauled: true, from: 4, lot: { amount: 1, coins: 8 } }
};

/** What can be sold. */
export const TRADED = RESOURCE_IDS.filter((id) => RESOURCES[id].lot);
/** What's carried from one building to another. Everything else is yours wherever you are; these are in one world. */
export const HAULED = RESOURCE_IDS.filter((id) => RESOURCES[id].hauled);
/** Whether someone with a house of this level has heard of it. */
export const isKnown = (id: ResourceId, level: number) => (RESOURCES[id].from ?? 1) <= level;

export const emptyStores = (): Stores => ({ coins: 0, food: 0, wood: 0, stone: 0, gems: 0, hats: 0, coal: 0, iron: 0, copper: 0, steel: 0 });

export const entries = (bag: Bag) =>
	RESOURCE_IDS.flatMap((id) => (bag[id] ? [[id, bag[id]] as [ResourceId, number]] : []));

export const canAfford = (stores: Stores, bag: Bag) => entries(bag).every(([id, n]) => stores[id] >= n);

export function addBag(to: Bag, bag: Bag, times = 1): Bag {
	for (const [id, n] of entries(bag)) to[id] = (to[id] ?? 0) + n * times;
	return to;
}

/** Scales a bag, rounding to whole units and dropping what rounds to nothing. */
export const scaleBag = (bag: Bag, by: number): Bag =>
	Object.fromEntries(entries(bag).flatMap(([id, n]) => (Math.round(n * by) ? [[id, Math.round(n * by)]] : [])));
