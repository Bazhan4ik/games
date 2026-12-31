import { defence } from './buildings/defence.ts';
import { mining } from './buildings/mining.ts';
import { resources } from './buildings/resources.ts';
import { town } from './buildings/town.ts';
import { transport } from './buildings/transport.ts';
import { workshops } from './buildings/workshops.ts';
import type { SeamId } from './land.ts';
import type { Bag, GoodId, ResourceId } from './resources.ts';
import type { WorldId } from './worlds/index.ts';

/** How a weapon's shot looks and travels. A `pot` is what balloon gnomes drop. */
export type ShotId = 'stone' | 'bolt' | 'ball' | 'shell' | 'tar' | 'flame' | 'bullet' | 'spark' | 'pot';

export interface Weapon {
	shot: ShotId;
	/** Tiles, measured from the middle of the building. */
	range: number;
	damage: number;
	/** Seconds between shots. */
	every: number;
	/** Thrown at a spot, hurting everything within this many tiles of it. Absent: follows one enemy. */
	splash?: number;
	/** Can't hit what flies. */
	low?: true;
	/** Whoever it hits is this many times slower for a few seconds. */
	slows?: number;
	/** Goes on to this many others who are close by. */
	leaps?: number;
}

/** One level of a building. Every field after `hp` is an optional part, and it can have any mix of them. */
export interface Level {
	name: string;
	/** Level of the House it takes. Two levels of a building may come with the same one, and there may be gaps. */
	from: number;
	/** If it takes up more room than the levels before it. An upgrade to it needs that room around the building. */
	size?: Size;
	/** Price of building it, or of getting here from the level before. */
	cost: Bag;
	/** Seconds of construction with every builder there. */
	seconds: number;
	/** Workers it takes to build. With fewer it goes on, but slower. */
	builders: number;
	hp: number;
	/** Workers it needs to run, once it's built. Without them it does nothing. */
	crew?: number;
	/** Workers who live here. */
	houses?: number;
	/** Room for each thing. What's in it can be used by anyone who has a way to get there. */
	stores?: Bag;
	produces?: {
		resource: GoodId;
		/** Seconds it takes to make one. */
		every: number;
		/** Stops when this many are waiting to be taken away. */
		holds: number;
		/** What goes into one. It has to be brought from a storage building. */
		uses?: Bag;
	};
	/** What it uses up just to keep going: this much every so many seconds. That has to be brought, too. */
	runs?: { on: Bag; every: number };
	/**
	 * People who take what it makes to a storage building, and fetch what it uses from one. They're part of its
	 * crew. It needs a way (`way`) all along, and how much goes on one trip is this times what that way can bear.
	 */
	haul?: { carriers: number; load: number };
	/** Things can be carried over this, see ways.ts. */
	way?: Way;
	/** Any kind of way can go through this, and stays as good as it was. */
	passes?: true;
	/** Trains go from here to another one of its kind, with whatever is in storage here. Only over rails. */
	train?: { load: number; speed: number };
	/**
	 * Brings up things from the world it opens. That world's `heart` is the other end: it takes what's in
	 * there, as long as there's room at the top. Its carriers bring that to storage.
	 */
	lift?: {
		/** How much goes up at a time, and seconds one way. */
		load: number;
		seconds: number;
		/** Room at the top for each kind of thing, until somebody has carried it off. */
		holds: number;
	};
	/** Speeds up buildings nearby that produce `resource`. */
	boost?: { resource: ResourceId; radius: number; amount: number };
	/** Sells what's brought here from storage, one customer at a time. */
	trade?: {
		/** Seconds between customers, and how many lots each one takes at most. */
		every: number;
		lots: number;
		/** Stops when this many coins are waiting to be taken away. */
		holds: number;
		/** The most of anything that can be bought here in one go. Smaller markets' portions are for sale too. */
		portion: number;
	};
	/** People can work around here when it's dark, within this many tiles. One coal lasts `burns` seconds; without that it needs none. */
	light?: { radius: number; burns?: number };
	/** Electricity, see power.ts: what it makes, what it takes, and what's connected by it. */
	makes?: number;
	draws?: number;
	wires?: { radius: number; reach: number };
	weapon?: Weapon;
	/** Hurts whoever walks over it, this much every second. */
	spikes?: number;
}

export interface Way {
	/** The higher the better. A way counts as the worst of its parts. */
	rank: number;
	/** Tiles a second. */
	speed: number;
	/** How many times as much goes on one trip as somebody can carry in a basket. */
	load: number;
}

export type Size = 1 | 2 | 3 | 4;

/** The tabs of the build menu, in order. */
export const CATEGORIES = {
	resources: 'Resources',
	workshops: 'Workshops',
	transport: 'Transport',
	town: 'Town',
	defence: 'Defence'
};
export type Category = keyof typeof CATEGORIES;

export interface BuildingDef {
	/** What it's for, for anyone who asks. */
	about: string;
	category: Category;
	/** Occupies size × size tiles, unless a level says otherwise. */
	size: Size;
	/** Where it can be built. Default: only at home. */
	worlds?: WorldId[];
	/** Enemies only attack it when it's in their way. */
	barrier?: true;
	/** Lies on the ground: anyone can walk over it, and enemies don't care about it. */
	flat?: true;
	/** Can only be built on this, and nothing else can be. */
	on?: SeamId;
	/** Can be put down on top of these, and replaces them. */
	over?: string[];
	/** Stay in build mode after placing one; dragging places a row. */
	repeat?: true;
	/** Not in the catalogue and can't be removed. */
	fixed?: true;
	/** Can't be moved. */
	rooted?: true;
	/** Finishing it opens this world. One is enough, and with people down there it has to stay. */
	opens?: WorldId;
	/** Put back up for free when the House falls: with these there's always a way to start again. */
	spared?: true;
	/** From the one in the build menu to the best. */
	levels: [Level, ...Level[]];
}

/**
 * Everything that can be built, by what it's for. The build menu has the first level of each; the rest are
 * upgrades. When either is possible depends on the level of the House (`from`).
 *
 * Add a level: add it to the end of a building's `levels`, and its picture to the same building in render/art/ (the
 * compiler insists on it). Add a building: the same, with a new name, in the file it belongs to.
 *
 * An upgrade should earn itself back a little faster than yet another one of the first kind, workers and all, or
 * nobody buys it: about 45 minutes at first, an hour and a half later on.
 */
export const BUILDINGS = { ...resources, ...mining, ...workshops, ...transport, ...town, ...defence };

export type BuildingId = keyof typeof BUILDINGS;
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
export const buildingDef = (id: BuildingId): BuildingDef => BUILDINGS[id];
/** Paths, fences and the like: what's laid in rows, and can be looked at without everything else. */
export const inRows = (id: BuildingId) => !!buildingDef(id).repeat;
/** Undefined when it doesn't get that good. */
export const levelDef = (id: BuildingId, level: number): Level | undefined => buildingDef(id).levels[level - 1];
/** Tiles along a side at a level. One that's getting bigger has its new size from the start, see `sizeOf` in grid.ts. */
export const sizeAt = (id: BuildingId, level: number): number => SIZES[id][Math.min(level, SIZES[id].length) - 1];
const SIZES = Object.fromEntries(
	BUILDING_IDS.map((id) => [id, buildingDef(id).levels.map((_, i, all) => Math.max(buildingDef(id).size, ...all.slice(0, i + 1).map((l) => l.size ?? 0)))])
) as Record<BuildingId, number[]>;
/** Whether there's a place for it in a world at all. */
export const belongs = (id: BuildingId, world: WorldId) => (buildingDef(id).worlds ?? ['home']).includes(world);
/** The highest level there is. */
export const TOP_LEVEL = BUILDINGS.house.levels.length;
/** What the build menu has in a world: everything that can be put up there from the ground. */
export const buildable = (world: WorldId) => BUILDING_IDS.filter((id) => !buildingDef(id).fixed && belongs(id, world));
/** Everything that has to be brought to a building before it does anything. */
export const needsOf = ({ produces, runs }: Level): Bag => ({ ...produces?.uses, ...runs?.on });
