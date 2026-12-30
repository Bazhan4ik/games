import type { BuildingId } from '../buildings.ts';
import { FIRST_RAID } from '../config.ts';
import { owns, ringOf, SIDES, type Survey } from '../land.ts';
import type { Building, Plot, Prop, World } from '../types.ts';
import { home } from './home.ts';
import { underground } from './underground.ts';

/**
 * Every world there is: a map of its own, with its own land, buildings, workers and storage. Coins are yours in all
 * of them; everything else is where it is, until a `lift` takes it to another.
 *
 * Add a world: an id here, a file next to this one for what's in it, and one in render/grounds/ for how it looks.
 * Then a building that `opens` it, and buildings that can be put up there (`worlds` in buildings.ts), at least its `heart`.
 */
export const WORLD_IDS = ['home', 'underground'] as const;
export type WorldId = (typeof WORLD_IDS)[number];

export interface WorldDef {
	name: string;
	/** What it's all about: it comes with the world and can't be taken away, the camera starts there, and when it falls the base has fallen. */
	heart: BuildingId;
	/** Whether there's anything there. Absent: it never ends. */
	reaches?: (plot: Plot) => boolean;
	/** Coins for one more plot, after this many and this many steps from the first. */
	price: (bought: number, ring: number) => number;
	/** What's on a plot nobody has opened yet. Always the same for the same seed, so it can be shown before it's paid for. */
	survey: (seed: number, plot: Plot, ring: number) => Survey;
	/** What's there from the start, on the plot in the middle. */
	start: (seed: number) => { buildings: Omit<Building, 'id'>[]; props: Omit<Prop, 'id'>[] };
	/** Trees grow, nests turn up by themselves and enemies come out of the woods, see nature.ts and raids.ts. */
	alive?: true;
	/** It's always dark there. */
	dark?: true;
	/** What it says on the buttons that take you there, and that open up a plot. */
	visit: string;
	open: string;
}

const WORLDS: Record<WorldId, WorldDef> = { home, underground };
export const worldDef = (id: WorldId) => WORLDS[id];

/** A world with only what it starts with. `id` gives out numbers that nothing else has. */
export function newWorld(type: WorldId, seed: number, id: () => number): World {
	const { buildings, props } = worldDef(type).start(seed);
	const named = <T extends object>(things: T[]) => things.map((t) => ({ id: id(), ...t }));
	return { type, land: [{ x: 0, y: 0 }], home: 1, nests: [], units: [], truce: 0, raids: { next: FIRST_RAID, sent: 0 }, buildings: named(buildings), props: named(props) };
}

export const surveyOf = (world: World, seed: number, plot: Plot) => worldDef(world.type).survey(seed, plot, ringOf(world, plot));
export const priceOf = (world: World, plot: Plot) => Math.round(worldDef(world.type).price(world.land.length - world.home, ringOf(world, plot)));

/** There's land there, and it borders on yours. */
export const canReach = (world: World, p: Plot) => (worldDef(world.type).reaches?.(p) ?? true) && SIDES.some((s) => owns(world, { x: p.x + s.x, y: p.y + s.y }));

/** Every plot that could be opened now, and on which side of your land it is. */
export function forSale(world: World): { plot: Plot; side: Plot }[] {
	const found = new Map<string, { plot: Plot; side: Plot }>();
	for (const own of world.land) for (const side of SIDES) {
		const plot = { x: own.x + side.x, y: own.y + side.y };
		const key = `${plot.x},${plot.y}`;
		if (!found.has(key) && !owns(world, plot) && canReach(world, plot)) found.set(key, { plot, side });
	}
	return [...found.values()];
}
