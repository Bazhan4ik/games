import type { BuildingDef } from '../../buildings.ts';
import type { ResourceId } from '../../resources.ts';
import type { Pen } from '../iso.ts';

/** What the still part of a building may depend on. Every combination is drawn once and kept. */
export interface Look {
	/** How full it is, 0–4. Only for buildings with `stages`. */
	stage: number;
	/** Fences and ways: on which sides it's joined to something (1: +x, 2: +y, 4: −x, 8: −y). */
	links: number;
	/** Stalls: what's out for sale. */
	goods?: ResourceId;
}

export interface Moment {
	/** Seconds, for anything that keeps moving. */
	time: number;
	/** Up and running. */
	working: boolean;
	/** Direction its weapon points on the map, and seconds since it fired. */
	angle: number;
	sinceShot: number;
	/** 0–1. */
	full: number;
	/** Either end of a lift: how far up it is, 0–1. Null while there's no lift. */
	cage: number | null;
	/** It gives light right now. */
	lit: boolean;
}

export interface Art {
	/** Rough height in tiles: room for the picture. */
	tall: number;
	stages?: true;
	/** The still part, in tile units from the building's top corner. */
	draw(pen: Pen, look: Look): void;
	/** Moving parts, drawn over it every frame. */
	animate?(pen: Pen, moment: Moment): void;
	/** If this level takes more tiles than the ones before: what's around it, and where in there the picture above goes. One that was built when it didn't goes without. */
	yard?: { x: number; y: number; back(pen: Pen): void; front?(pen: Pen): void };
}

type OnePer<Levels> = { [Level in keyof Levels]: Art };
/** Pictures for a list of buildings: exactly one for every level. */
export type ArtFor<Defs extends Record<string, BuildingDef>> = { [Id in keyof Defs]: OnePer<Defs[Id]['levels']> };
