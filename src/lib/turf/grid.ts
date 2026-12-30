import { buildingDef, levelDef, sizeAt, type BuildingId, type Way } from './buildings.ts';
import { PLOT } from './config.ts';
import { seamSize, type Survey } from './land.ts';
import { nestDef } from './nests.ts';
import type { Building, Nest, Prop, Seam, Vec, World } from './types.ts';
import { surveyOf } from './worlds/index.ts';

export const sizeOf = (b: Building) => b.size ?? sizeAt(b.type, b.level);
export const centerOf = (b: Building): Vec => ({ x: b.x + sizeOf(b) / 2, y: b.y + sizeOf(b) / 2 });

/** Distance from a point to the nearest edge of a square of tiles; 0 inside it. */
export const distanceToSquare = (at: Vec, size: number, x: number, y: number) =>
	Math.hypot(Math.max(at.x - x, 0, x - at.x - size), Math.max(at.y - y, 0, y - at.y - size));
export const distanceTo = (b: Building, x: number, y: number) => distanceToSquare(b, sizeOf(b), x, y);
export const distanceToNest = (n: Nest, x: number, y: number) => distanceToSquare(n, nestDef(n.type).size, x, y);

/** Only marked out on the grass: nobody has started building it yet. */
export const isPlanned = (b: Building) => b.work > 0 && !b.next && !b.begun && !b.ruined && !b.moved;
/** It has been finished once: it keeps its room and its people during an upgrade. */
export const stands = (b: Building) => !b.ruined && (b.work <= 0 || b.next !== undefined || !!b.moved);

/** What a tile can be used as until the work on it is done: a path that's to become a road is still a path. */
const nowOf = (b: Building) => (b.under && b.work > 0 ? b.under : b);

/** Enemies have to go around it or through it. */
export const blocks = (b: Building) => !b.ruined && (isPlanned(b) ? !!b.under && !!buildingDef(b.under.type).barrier : !buildingDef(b.type).flat);

/** The rank of something that any way can go through. */
const ANY = 99;

/** What's on each tile of your land. Rebuilt from the save whenever something changes, and as big as the land is. */
export class Grid {
	/** Top corner and size of the rectangle around all land. */
	x0 = 0;
	y0 = 0;
	width = 0;
	height = 0;
	#land = new Uint8Array(0);
	#water = new Uint8Array(0);
	#ways = new Uint8Array(0);
	#buildings: (Building | null)[] = [];
	#props: (Prop | null)[] = [];
	#nests: (Nest | null)[] = [];
	#seams: (Seam | null)[] = [];
	/** Everything in the ground of your land, and every tile with water on it. */
	seams: Seam[] = [];
	water: Vec[] = [];
	/** Which kinds of way there are somewhere, the best first. */
	kinds: Way[] = [];
	/** What nature put on each plot, by its place: that never changes. */
	#found = new Map<string, Survey>();
	/** Goes up on every change, so enemies know when their path is out of date. */
	version = 0;
	/** And this one only when it matters to whoever carries things around. */
	waysVersion = 0;
	#laid = 0;

	rebuild(world: World, seed: number) {
		const { land, buildings, props, nests } = world;
		const xs = land.map((p) => p.x);
		const ys = land.map((p) => p.y);
		this.x0 = Math.min(...xs) * PLOT;
		this.y0 = Math.min(...ys) * PLOT;
		this.width = (Math.max(...xs) + 1) * PLOT - this.x0;
		this.height = (Math.max(...ys) + 1) * PLOT - this.y0;

		const tiles = this.width * this.height;
		this.#land = new Uint8Array(tiles);
		this.#water = new Uint8Array(tiles);
		this.#ways = new Uint8Array(tiles);
		this.#buildings = new Array(tiles).fill(null);
		this.#props = new Array(tiles).fill(null);
		this.#nests = new Array(tiles).fill(null);
		this.#seams = new Array(tiles).fill(null);
		const fill = <T>(into: { [i: number]: T }, x: number, y: number, size: number, value: T) => {
			for (let ty = y; ty < y + size; ty++) {
				for (let tx = x; tx < x + size; tx++) {
					const i = this.index(tx, ty);
					if (i >= 0) into[i] = value;
				}
			}
		};
		for (const p of land) fill(this.#land, p.x * PLOT, p.y * PLOT, PLOT, 1);
		for (const p of props) fill(this.#props, p.x, p.y, 1, p);
		for (const n of nests) fill(this.#nests, n.x, n.y, nestDef(n.type).size, n);

		const kinds = new Map<number, Way>();
		let laid = 7;
		const note = (n: number) => (laid = (Math.imul(laid, 31) + n) | 0);
		for (const b of buildings) {
			fill(this.#buildings, b.x, b.y, sizeOf(b), b);
			const { type, level } = nowOf(b);
			const { way, passes } = levelDef(type, level)!;
			const usable = !b.ruined && (nowOf(b) !== b || b.work <= 0 || b.next !== undefined);
			if (usable && (way || passes)) fill(this.#ways, b.x, b.y, sizeOf(b), way?.rank ?? ANY);
			if (usable && way) kinds.set(way.rank, way);
			for (const n of [b.id, b.x, b.y, sizeOf(b), b.level, stands(b) ? 1 : 0, usable ? 1 : 0]) note(n);
		}
		this.kinds = [...kinds.values()].sort((a, b) => b.rank - a.rank);
		if (laid !== this.#laid) this.waysVersion++;
		this.#laid = laid;

		const found = land.map((p) => {
			const key = `${p.x},${p.y}`;
			let survey = this.#found.get(key);
			if (!survey) this.#found.set(key, (survey = surveyOf(world, seed, p)));
			return survey;
		});
		this.seams = found.flatMap((f) => f.seams);
		this.water = found.flatMap((f) => f.water);
		for (const s of this.seams) fill(this.#seams, s.x, s.y, seamSize(s), s);
		for (const w of this.water) fill(this.#water, w.x, w.y, 1, 1);
		this.version++;
	}

	/** Number of the tile a point is on, or -1 outside the rectangle. */
	index(x: number, y: number): number {
		const tx = Math.floor(x) - this.x0;
		const ty = Math.floor(y) - this.y0;
		return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height ? ty * this.width + tx : -1;
	}

	/** It's yours. */
	owns(x: number, y: number): boolean {
		return this.#land[this.index(x, y)] === 1;
	}

	/** There's water: nobody can build or walk there. */
	wet(x: number, y: number): boolean {
		return this.#water[this.index(x, y)] === 1;
	}

	building(x: number, y: number): Building | null {
		return this.#buildings[this.index(x, y)] ?? null;
	}

	prop(x: number, y: number): Prop | null {
		return this.#props[this.index(x, y)] ?? null;
	}

	nest(x: number, y: number): Nest | null {
		return this.#nests[this.index(x, y)] ?? null;
	}

	seam(x: number, y: number): Seam | null {
		return this.#seams[this.index(x, y)] ?? null;
	}

	/** How good a way there is on this tile, ready to be used: 0 for none. */
	rank(x: number, y: number): number {
		return this.#ways[this.index(x, y)] ?? 0;
	}

	/** The building in the way on this tile, if any. */
	blocker(x: number, y: number): Building | null {
		const b = this.building(x, y);
		return b && blocks(b) ? b : null;
	}

	/**
	 * Whether there's room for a building of this many tiles along a side. `ignore` is one that's being moved, or has to
	 * grow. One that grows takes the place of any path that's there: it's still next to the rest of it.
	 */
	fits(type: BuildingId, size: number, x: number, y: number, ignore?: Building, grows = false): boolean {
		const { on, over } = buildingDef(type);
		for (let ty = y; ty < y + size; ty++) {
			for (let tx = x; tx < x + size; tx++) {
				if (!this.owns(tx, ty) || this.wet(tx, ty) || this.prop(tx, ty)) return false;
				// A mine goes exactly on its seam, and nothing else goes on one.
				const seam = this.seam(tx, ty);
				if (seam?.seam !== on || (seam && on && (seam.x !== x || seam.y !== y))) return false;
				const there = this.building(tx, ty);
				const makesWay = !there || there === ignore || (grows && !!levelDef(there.type, there.level)!.way) || (over?.includes(there.type) && there.work <= 0 && !there.ruined);
				if (!makesWay) return false;
				// Not on a nest's doorstep: whoever lives there has to be able to get out.
				for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.nest(tx + dx, ty + dy)) return false;
			}
		}
		return true;
	}
}
