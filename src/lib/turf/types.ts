import type { BuildingId, ShotId } from './buildings.ts';
import type { NestId } from './nests.ts';
import type { SeamId } from './land.ts';
import type { PropId } from './props.ts';
import type { Bag, ResourceId, Stores } from './resources.ts';
import type { UnitId } from './units.ts';
import type { WorldId } from './worlds/index.ts';

/** Map positions are in tiles; x runs down-right on screen and y down-left. */
export interface Vec {
	x: number;
	y: number;
}

export interface Building {
	id: number;
	type: BuildingId;
	/** Top corner of its square of tiles. */
	x: number;
	y: number;
	/** Tiles along a side, if that's not what its level says: it's from before, or about to get bigger. */
	size?: number;
	/** Where it stood before the upgrade that's being done, if that takes more room. */
	was?: Vec & { size: number };
	level: number;
	hp: number;
	/** Produced, or earned by a stall, and waiting to be collected. */
	stock: number;
	/** Seconds of construction left, with every builder there; 0 when it's finished. */
	work: number;
	/** What `work` started at. */
	span?: number;
	/** Work has started. Before that a new building is only marked out, and an upgrade doesn't show. */
	begun?: true;
	/** It's being put up again somewhere else: out of action, but as strong as it was. */
	moved?: true;
	/** Paid to go faster, until this job is done. It takes more workers, too. */
	rush?: true;
	/** Its turn for workers: lower goes first. */
	turn?: number;
	/** Its place in the line for a crew of its own, once the player has moved somebody. Until then that's its id: whoever was built first. */
	post?: number;
	/** Level it's being upgraded to. Absent while it's being built or repaired. */
	next?: number;
	/** Wrecked: does nothing and doesn't block the way until its repair has started. */
	ruined?: true;
	/** Stalls: what's put out for sale, how much of it to hold back, and seconds until the next customer. */
	sells?: ResourceId;
	keep?: number;
	wait?: number;
	/** Storage: the coal, steel and such in this one. Buildings that use those, and a `lift`: what's been brought in. */
	goods?: Bag;
	/** A `lift`: what's on its way up, or null for an empty one that's going back down. Absent while it waits at the bottom. */
	cage?: { load: Bag | null; left: number };
	/** The bottom of a `lift`: what shouldn't go up. */
	stays?: ResourceId[];
	/** Where its carriers are, one entry for each; null for one who's in. */
	trips?: (Trip | null)[];
}

/** Somebody on their way to a storage building and back. */
export interface Trip {
	/** The storage building. */
	to: number;
	/** Seconds one way, and how many are left of the way they're on now. */
	seconds: number;
	left: number;
	back?: true;
	load: Bag;
	/** What to bring back. */
	fetch?: ResourceId;
}

/** Something in the ground, like coal: a square of tiles that only one kind of building can go on. Follows from the seed, like everything on new land. */
export interface Seam {
	seam: SeamId;
	x: number;
	y: number;
}

export interface Prop {
	id: number;
	type: PropId;
	x: number;
	y: number;
	/** Seconds of clearing left; absent when nobody ever started. */
	work?: number;
	/** Marked for clearing: its turn for workers, lower goes first. */
	turn?: number;
	/** Picks one of the prop's looks. */
	variant: number;
	/** What's in a statue, on top of what every statue gives. */
	loot?: Bag;
	/** Which gnome a statue was. */
	was?: UnitId;
}

/** A square of PLOT × PLOT tiles, counted in plots from the first one. Can be negative. */
export interface Plot {
	x: number;
	y: number;
}

/** Where enemies live. A destroyed one is simply gone. */
export interface Nest {
	id: number;
	type: NestId;
	x: number;
	y: number;
	hp: number;
	/** What it started at; it grows with age. See `rankOf`. */
	rank: number;
	/** Seconds since its land was opened, or since it turned up. */
	age: number;
	/** Seconds until the next party, and how many there have been. */
	timer: number;
	sent: number;
	/** What was stolen from you and brought here. Yours again once it's destroyed. */
	stash: Bag;
	/** It wasn't on the land when that was opened, but turned up later. */
	settled?: true;
}

/** Everything on the map that can be tapped. */
export type Thing = Building | Prop | Nest | Seam | Plot;
export const isBuilding = (t: Thing): t is Building => 'level' in t;
export const isNest = (t: Thing): t is Nest => 'rank' in t;
export const isProp = (t: Thing): t is Prop => 'variant' in t;
export const isSeam = (t: Thing): t is Seam => 'seam' in t;

/** One map, and the base on it. */
export interface World {
	type: WorldId;
	/** Plots that are yours, in the order they were opened. Any shape; the first `home` came with it. */
	land: Plot[];
	home: number;
	nests: Nest[];
	units: Unit[];
	/** Seconds of peace left after the House fell. */
	truce: number;
	buildings: Building[];
	props: Prop[];
}

/** Everything that gets saved. Bump `version` and migrate in save.ts when the shape changes. */
export interface Save {
	version: 4;
	/** Decides what's on land that isn't open yet. */
	seed: number;
	/** What's yours in every world. Not what's `hauled`: that's in the storage buildings. */
	stores: Stores;
	/** The one you started in, and any you've found since. */
	worlds: World[];
	/** No two things have the same id, wherever they are. */
	nextId: number;
	/** Epoch ms up to which it has been played, to work out what grew while you were away. */
	savedAt: number;
}

/** Something to be done by workers: a building site, an upgrade, a repair, or a prop to clear. */
export interface Job {
	thing: Building | Prop;
	/** Workers it takes to go at full speed, and how many are on it. */
	needs: number;
	hands: number;
}

export interface Labour {
	/** Everyone living here. */
	total: number;
	/** Workers all buildings in working order need together. */
	posts: number;
	/** The buildings that have workers of their own, whether they're there now or off on a job. */
	manned: Set<Building>;
	/** The buildings that are being run right now, and how many workers that takes. */
	staffed: Set<Building>;
	crew: number;
	/** All jobs, in the order they get workers. */
	jobs: Job[];
	/** Workers on jobs. */
	building: number;
	/** Workers who belong to no building. */
	spare: number;
}

export interface Unit {
	id: number;
	type: UnitId;
	x: number;
	y: number;
	hp: number;
	maxHp: number;
	/** Tiles still to walk through, and the map version they were worked out for. */
	path: Vec[];
	pathFor: string;
	/** Building it's heading for. */
	target: number | null;
	/** Seconds until it thinks about its target again. */
	rethink: number;
	cooldown: number;
	/** Underground: can't be hit. */
	under: boolean;
	/** Got what it came for and is on its way back to its nest. */
	leaving: boolean;
	loot: Bag;
	/** Free for `UnitDef.act`. */
	timer: number;
	/** For drawing: direction on screen, whether it's walking, seconds since its last hit. */
	face: 1 | -1;
	moving: boolean;
	sinceHit: number;
	/** Nest it came from. */
	nest?: number;
}

export interface Shot {
	shot: ShotId;
	from: Vec & { z: number };
	to: Vec & { z: number };
	/** Unit it follows, or null for one that flies to a spot. */
	unit: Unit | null;
	/** Seconds of flight, and how many have passed. */
	flight: number;
	t: number;
	damage: number;
	splash?: number;
	/** Building a pot is dropped on. */
	building?: number;
	/** Nest it's aimed at. */
	nest?: number;
}

/** What a building's weapon is doing. */
export interface Gun {
	cooldown: number;
	/** Direction it points, in map space. */
	angle: number;
	sinceShot: number;
}

/** What was carried off when the House fell, and the nest it went to. */
export interface Fall {
	lost: Bag;
	nest: Nest | null;
}

/** Things worth seeing or hearing. The simulation only emits them; it never waits for anyone. */
export type SimEvent =
	| { type: 'placed' | 'started' | 'rushed' | 'finished' | 'wrecked' | 'removed'; building: Building }
	| { type: 'collected'; x: number; y: number; resource: ResourceId; amount: number }
	| { type: 'full'; x: number; y: number; resource: ResourceId }
	| { type: 'gained'; x: number; y: number; bag: Bag }
	| { type: 'fired'; shot: ShotId; x: number; y: number; z: number }
	| { type: 'landed'; shot: ShotId; x: number; y: number; z: number }
	| { type: 'whacked'; x: number; y: number }
	| { type: 'stole'; x: number; y: number; bag: Bag }
	| { type: 'beaten'; unit: Unit }
	| { type: 'party' | 'smashed' | 'settled'; nest: Nest }
	| { type: 'opened'; plot: Plot }
	| { type: 'discovered'; world: WorldId }
	| { type: 'fell'; fall: Fall }
	| { type: 'surfaced' | 'summon'; x: number; y: number }
	| { type: 'cleared' | 'sprouted'; prop: Prop }
	| { type: 'sold'; building: Building; resource: ResourceId; amount: number; coins: number };
