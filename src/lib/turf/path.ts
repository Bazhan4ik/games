import { buildingDef } from './buildings.ts';
import { PATH_SPEED } from './config.ts';
import type { Grid } from './grid.ts';
import type { Building, Vec } from './types.ts';

const SQUEEZE = 3;
const STEPS: [number, number][] = [
	[1, 0], [-1, 0], [0, 1], [0, -1],
	[1, 1], [1, -1], [-1, 1], [-1, -1]
];

/** Kept between searches: land can get big, and clearing it for every enemy would take longer than looking. */
let cost = new Float32Array(0);
let came = new Int32Array(0);
/** Search in which a tile was last reached, and last finished with. */
let reached = new Uint32Array(0);
let done = new Uint32Array(0);
let search = 0;

/**
 * Cheapest way (A*) over your land from a point into a square of tiles, as tile centres. Buildings can
 * be walked *through* at a cost that grows with their hit points: an enemy takes a detour around a
 * fence when it's short, and breaks through when it isn't. Whoever follows the path has to knock down
 * what's in the way. With `friendly` it's for people who live here: fences are
 * free, as they climb over their own, and paths are quicker. `own` is a building they can walk out of.
 */
export function findPath(grid: Grid, from: Vec, goal: Vec & { size: number }, friendly = false, own?: Building): Vec[] {
	const { x0, y0, width } = grid;
	const tiles = width * grid.height;
	if (cost.length < tiles) {
		cost = new Float32Array(tiles);
		came = new Int32Array(tiles);
		reached = new Uint32Array(tiles);
		done = new Uint32Array(tiles);
		search = 0;
	}
	search++;
	const heap: [number, number][] = [];
	const paths = friendly && grid.hasPaths;
	// It may be paths all the way.
	const pace = paths ? 1 / PATH_SPEED : 1;

	const estimate = (x: number, y: number) => {
		const dx = Math.max(goal.x - x, 0, x - goal.x - goal.size + 1);
		const dy = Math.max(goal.y - y, 0, y - goal.y - goal.size + 1);
		return (Math.max(dx, dy) + 0.41 * Math.min(dx, dy)) * pace;
	};
	const extra = (x: number, y: number) => {
		const b = grid.blocker(x, y);
		if (b) return b === own || (friendly && buildingDef(b.type).barrier) ? 0 : 3 + b.hp / 20;
		return grid.prop(x, y) || grid.nest(x, y) ? SQUEEZE : 0;
	};

	if (!grid.owns(from.x, from.y)) return [];
	const start = grid.index(from.x, from.y);
	cost[start] = 0;
	came[start] = -1;
	reached[start] = search;
	push(heap, [estimate(Math.floor(from.x), Math.floor(from.y)), start]);

	while (heap.length) {
		const [, at] = pop(heap);
		if (done[at] === search) continue;
		done[at] = search;
		const x = (at % width) + x0;
		const y = Math.floor(at / width) + y0;
		if (estimate(x, y) === 0) {
			const path: Vec[] = [];
			for (let i = at; i !== start; i = came[i]) path.push({ x: (i % width) + x0 + 0.5, y: Math.floor(i / width) + y0 + 0.5 });
			return path.reverse();
		}

		for (const [dx, dy] of STEPS) {
			const nx = x + dx;
			const ny = y + dy;
			if (!grid.owns(nx, ny)) continue;
			const next = grid.index(nx, ny);
			if (done[next] === search) continue;
			// No cutting corners: whatever is in the way is met head-on, and so is the edge of the land.
			if (dx && dy && (grid.blocker(nx, y) || grid.blocker(x, ny) || grid.blocker(nx, ny) || !grid.owns(nx, y) || !grid.owns(x, ny))) continue;
			const total = cost[at] + (dx && dy ? 1.41 : 1) * (paths && grid.paved(nx, ny) ? pace : 1) + extra(nx, ny);
			if (reached[next] !== search || total < cost[next]) {
				cost[next] = total;
				came[next] = at;
				reached[next] = search;
				push(heap, [total + estimate(nx, ny), next]);
			}
		}
	}
	return [];
}

function push(heap: [number, number][], item: [number, number]) {
	let i = heap.push(item) - 1;
	while (i > 0) {
		const parent = (i - 1) >> 1;
		if (heap[parent][0] <= item[0]) break;
		heap[i] = heap[parent];
		i = parent;
	}
	heap[i] = item;
}

function pop(heap: [number, number][]): [number, number] {
	const top = heap[0];
	const last = heap.pop()!;
	if (!heap.length) return top;
	let i = 0;
	for (;;) {
		let child = i * 2 + 1;
		if (child >= heap.length) break;
		if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
		if (heap[child][0] >= last[0]) break;
		heap[i] = heap[child];
		i = child;
	}
	heap[i] = last;
	return top;
}
