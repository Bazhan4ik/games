import type { BiomeId } from './biomes.ts';
import type { BuildingId, ShotId } from './buildings.ts';
import type { NestId } from './nests.ts';
import type { SeamId } from './land.ts';
import type { PropId } from './props.ts';
import type { Bag, GoodId, ResourceId } from './resources.ts';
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
	/** Produced, or earned by a stall, and waiting to be taken to storage. */
	stock: number;
	/** Seconds of construction left, with every builder there; 0 when it's finished. */
	work: number;
	/** What `work` started at. */
	span?: number;
	/** Work has started. Before that a new building is only marked out, and an upgrade doesn't show. */
	begun?: true;
	/** It's being put up again somewhere else: out of action, but as strong as it was. This is where it came from. */
	moved?: Vec;
	/** It was a wreck, and is being put back up. */
	mends?: true;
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
	/** What it was put down on, and turns into: a path that's becoming a road stays a path until that's done. */
	under?: { type: BuildingId; level: number };
	/** Stalls: what's put out for sale, how much of it to leave in storage, and seconds until the next customer. */
	sells?: GoodId;
	keep?: number;
	wait?: number;
	/** What's in it: in storage, or brought here to be used or sold. */
	goods?: Bag;
	/** Lamps: seconds until the next coal. */
	fuel?: number;
	/** Stations: its trains take away what's in it. Without this others bring things here. */
	sends?: true;
	/** A `lift`: what's on its way up, or null for an empty one that's going back down. Absent while it waits at the bottom. */
	cage?: { load: Bag | null; left: number };
	/** The bottom of a `lift`: what shouldn't go up. */
	stays?: GoodId[];
	/** Where its carriers are, one entry for each; null for one who's in. */
	trips?: (Trip | null)[];
	/** Seconds since one of them last left. */
	rest?: number;
}

/** Somebody on their way to a storage building and back, or a train. */
export interface Trip {
	/** The storage building. */
	to: number;
	/** Seconds one way, and how many are left of the way they're on now. */
	seconds: number;
	left: number;
	back?: true;
	/** The most that fits, and what's on board. */
	room: number;
	load: Bag;
	/** What to bring back. */
	fetch?: GoodId;
	/** What it's going over, see `Way.rank`: that decides what's used for it. */
	rank: number;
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
export const isNest = (t: Thing): t is Nest => 'stash' in t;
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
	/** Seconds until somebody comes out of the woods, and how often that has happened. */
	raids: { next: number; sent: number };
	buildings: Building[];
	props: Prop[];
}

/** Everything that gets saved. When its shape changes, raise VERSION in save.ts, and bring over older ones there if that's possible. */
export interface Save {
	version: 5;
	/** Decides what the map is like, and what's on land that isn't open yet. */
	seed: number;
	/** The only thing that's yours wherever you are. The rest is in the storage buildings. */
	coins: number;
	/** Seconds since the first morning, which is also what time of day it is. */
	time: number;
	/** And how many of those somebody was playing: enemies get stronger by that. */
	played: number;
	/** The one you started in, and any you've found since. */
	worlds: World[];
	/** No two things have the same id, wherever they are. */
	nextId: number;
	/** Epoch ms up to which it has been played, to work out what happened while you were away. */
	savedAt: number;
}

/** Something to be done by workers: a building site, an upgrade, a repair, or a prop to clear. */
export interface Job {
	thing: Building | Prop;
	/** Workers it takes to go at full speed, and how many are on it. */
	needs: number;
	hands: number;
}

/** Why a building isn't doing anything. In this order: the first one that's true is what has to be seen to. */
export type Trouble =
	| { is: 'crew' | 'dark' | 'power' | 'way' | 'full' | 'unsold' }
	/** Has run out of something it can't go on without. `apart`: there is some, but in storage it isn't connected to. */
	| { is: 'lacks'; what: GoodId; apart?: boolean };

/** Who is doing what right now. */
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
	/** Got what it came for, or has had enough, and is on its way back to where it came from. */
	leaving: boolean;
	loot: Bag;
	/** Free for `UnitDef.act`. */
	timer: number;
	/** For drawing: direction on screen, whether it's walking, seconds since its last hit. */
	face: 1 | -1;
	moving: boolean;
	sinceHit: number;
	/** How strong it is for its kind, see strength.ts: it takes more of a beating, hits harder and is worth more. */
	rank: number;
	/** Nest it came from. */
	nest?: number;
	/** Or where in the woods it came from, where it sets foot on your land, and how many seconds it stays. */
	from?: Vec;
	via?: Vec;
	stays?: number;
	/** Not on your land yet, or not any more. */
	outside?: true;
	/** Stuck in tar: how many times slower, and for how many seconds. */
	slow?: { by: number; left: number };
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
	low?: true;
	slows?: number;
	leaps?: number;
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
	/** Something was brought to storage. */
	| { type: 'stored'; building: Building; from: Building; bag: Bag }
	| { type: 'gained'; x: number; y: number; bag: Bag }
	| { type: 'fired'; shot: ShotId; x: number; y: number; z: number }
	| { type: 'landed'; shot: ShotId; x: number; y: number; z: number }
	| { type: 'whacked'; x: number; y: number }
	| { type: 'stole'; x: number; y: number; bag: Bag }
	| { type: 'beaten'; unit: Unit }
	| { type: 'party' | 'smashed' | 'settled'; nest: Nest }
	| { type: 'raid'; x: number; y: number; biome: BiomeId }
	| { type: 'dusk' | 'dawn' }
	| { type: 'zapped'; way: (Vec & { z: number })[] }
	| { type: 'opened'; plot: Plot }
	| { type: 'discovered'; world: WorldId }
	| { type: 'fell'; fall: Fall }
	| { type: 'surfaced' | 'summon'; x: number; y: number }
	| { type: 'cleared' | 'sprouted'; prop: Prop }
	| { type: 'sold'; building: Building; resource: ResourceId; amount: number; coins: number };
