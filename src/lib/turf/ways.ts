import { levelDef, type Way } from './buildings.ts';
import { LOADING } from './config.ts';
import { sizeOf, stands, type Grid } from './grid.ts';
import type { Building, Vec } from './types.ts';

/** How to get from one building to a storage building: where somebody is after how many seconds. */
export interface Route {
	to: Building;
	way: Way;
	points: (Vec & { t: number })[];
	seconds: number;
}

/** Storage buildings to choose from. The rest is too far away to matter. */
const NEAREST = 14;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Paths, roads and rails. A building is connected to a storage building when there's a way all along from a tile next
 * to the one to a tile next to the other. A storage building isn't in the way: carriers go in on one side and out on
 * the other, so whatever is connected to one is connected to everything behind it. There may be a short one over a path and a longer one over rails: those are
 * two routes, and whoever goes there can pick.
 */
export class Ways {
	#grid: Grid;
	#version = -1;
	#routes = new Map<number, Route[]>();

	constructor(grid: Grid) {
		this.#grid = grid;
	}

	/** All ways from a building to storage, the shortest first for every kind of way. Trains get to see the ones far away, too. */
	from(b: Building): Route[] {
		if (this.#version !== this.#grid.waysVersion) {
			this.#routes.clear();
			this.#version = this.#grid.waysVersion;
		}
		let routes = this.#routes.get(b.id);
		if (!routes) this.#routes.set(b.id, (routes = this.#grid.kinds.flatMap((way) => this.#look(b, way, levelDef(b.type, b.level)!.train ? Infinity : NEAREST))));
		return routes;
	}

	/** One of those, for somebody who's on the way already. */
	route = (b: Building, to: number, rank: number) => this.from(b).find((r) => r.to.id === to && r.way.rank === rank);

	/** Spreads out from a building, over everything that's at least as good as this. */
	#look(b: Building, way: Way, most: number): Route[] {
		const grid = this.#grid;
		const came = new Map<number, number>();
		const queue: number[] = [];
		// No engine fits through a shed. And next door to one isn't enough: it takes a path to get started.
		const onFoot = !levelDef(b.type, b.level)!.train;
		const isDepot = (at: Building | null): at is Building => !!at && at !== b && stands(at) && !!levelDef(at.type, at.level)!.stores;
		const go = (x: number, y: number, before: number) => {
			if (grid.rank(x, y) < way.rank && !(onFoot && before >= 0 && isDepot(grid.building(x, y)))) return;
			const at = grid.index(x, y);
			if (came.has(at)) return;
			came.set(at, before);
			queue.push(at);
		};
		const size = sizeOf(b);
		for (let i = 0; i < size; i++) {
			go(b.x + i, b.y - 1, -1);
			go(b.x + i, b.y + size, -1);
			go(b.x - 1, b.y + i, -1);
			go(b.x + size, b.y + i, -1);
		}
		const routes: Route[] = [];
		const seen = new Set<Building>([b]);
		for (let i = 0; i < queue.length && routes.length < most; i++) {
			const at = queue[i];
			const x = (at % grid.width) + grid.x0;
			const y = Math.floor(at / grid.width) + grid.y0;
			for (const [dx, dy] of SIDES) {
				const to = grid.building(x + dx, y + dy);
				if (to && !seen.has(to)) {
					seen.add(to);
					if (isDepot(to)) routes.push(this.#walk(to, way, came, at));
				}
				go(x + dx, y + dy, at);
			}
		}
		return routes;
	}

	#walk(to: Building, way: Way, came: Map<number, number>, last: number): Route {
		const { width, x0, y0 } = this.#grid;
		const tiles: number[] = [];
		for (let at = last; at >= 0; at = came.get(at)!) tiles.push(at);
		const points = tiles.reverse().map((at, i) => ({ x: (at % width) + x0 + 0.5, y: Math.floor(at / width) + y0 + 0.5, t: LOADING + i / way.speed }));
		return { to, way, points, seconds: LOADING + tiles.length / way.speed };
	}
}

/* ---- Along a way ---- */

export const lengthOf = (points: Vec[]) => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);

/** This many tiles along it. Before it starts and after it ends it goes straight on. */
export function along(points: Vec[], at: number): Vec {
	let i = 1;
	for (; i < points.length - 1; i++) {
		const length = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
		if (at <= length) break;
		at -= length;
	}
	const [a, b] = [points[i - 1], points[i] ?? points[i - 1]];
	const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
	return { x: a.x + ((b.x - a.x) * at) / length, y: a.y + ((b.y - a.y) * at) / length };
}

/** Something on wheels there, this far apart: it takes corners a wheel at a time. */
export function onWheels(points: Vec[], at: number, apart: number): Vec & { dx: number; dy: number } {
	const [front, rear] = [along(points, at + apart / 2), along(points, at - apart / 2)];
	return { x: (front.x + rear.x) / 2, y: (front.y + rear.y) / 2, dx: front.x - rear.x, dy: front.y - rear.y };
}
