import { buildingDef, sizeAt, type BuildingId } from './buildings.ts';
import { PLOT } from './config.ts';
import { seamSize } from './land.ts';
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

/** Everyone has to go around it or through it. */
export const blocks = (b: Building) => !b.ruined && !isPlanned(b) && !buildingDef(b.type).flat;

/** What's on each tile of your land. Rebuilt from the save whenever something changes, and as big as the land is. */
export class Grid {
	/** Top corner and size of the rectangle around all land. */
	x0 = 0;
	y0 = 0;
	width = 0;
	height = 0;
	#land = new Uint8Array(0);
	#buildings: (Building | null)[] = [];
	#props: (Prop | null)[] = [];
	#nests: (Nest | null)[] = [];
	#seams: (Seam | null)[] = [];
	/** Everything in the ground of your land. */
	seams: Seam[] = [];
	/** What's in the ground of each plot, by its place: it never changes. */
	#found = new Map<string, Seam[]>();
	/** There's a path somewhere. */
	hasPaths = false;
	/** Goes up on every change, so paths know when they're out of date. */
	version = 0;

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
		for (const b of buildings) fill(this.#buildings, b.x, b.y, sizeOf(b), b);
		this.hasPaths = buildings.some((b) => buildingDef(b.type).flat);
		this.seams = land.flatMap((p) => {
			const key = `${p.x},${p.y}`;
			let found = this.#found.get(key);
			if (!found) this.#found.set(key, (found = surveyOf(world, seed, p).seams));
			return found;
		});
		for (const s of this.seams) fill(this.#seams, s.x, s.y, seamSize(s), s);
		this.version++;
	}

	/** Number of the tile a point is on, or -1 outside the rectangle. */
	index(x: number, y: number): number {
		const tx = Math.floor(x) - this.x0;
		const ty = Math.floor(y) - this.y0;
		return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height ? ty * this.width + tx : -1;
	}

	/** It's yours: it can be built on and walked on. */
	owns(x: number, y: number): boolean {
		return this.#land[this.index(x, y)] === 1;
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

	/** A finished path: people get along faster here. */
	paved(x: number, y: number): boolean {
		if (!this.hasPaths) return false;
		const b = this.building(x, y);
		return !!b && b.work <= 0 && !b.ruined && !!buildingDef(b.type).flat;
	}

	/** The building in the way on this tile, if any. */
	blocker(x: number, y: number): Building | null {
		const b = this.building(x, y);
		return b && blocks(b) ? b : null;
	}

	/** Whether there's room for a building of this many tiles along a side. `ignore` is one that's being moved, or has to grow. */
	fits(type: BuildingId, size: number, x: number, y: number, ignore?: Building): boolean {
		const { on } = buildingDef(type);
		for (let ty = y; ty < y + size; ty++) {
			for (let tx = x; tx < x + size; tx++) {
				if (!this.owns(tx, ty) || this.prop(tx, ty)) return false;
				// A mine goes exactly on its seam, and nothing else goes on one.
				const seam = this.seam(tx, ty);
				if (seam?.seam !== on || (seam && on && (seam.x !== x || seam.y !== y))) return false;
				const there = this.building(tx, ty);
				if (there && there !== ignore) return false;
				// Not on a nest's doorstep: whoever lives there has to be able to get out.
				for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.nest(tx + dx, ty + dy)) return false;
			}
		}
		return true;
	}
}
