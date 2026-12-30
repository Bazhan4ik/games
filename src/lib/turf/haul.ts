import { needsOf, type Level } from './buildings.ts';
import { BATCHES, LOADING, PATIENCE, RESERVE } from './config.ts';
import { centerOf, sizeOf } from './grid.ts';
import { addBag, entries, GOODS, isGood, type Bag, type GoodId, type ResourceId } from './resources.ts';
import type { Sim } from './sim.ts';
import { shelfOf } from './trade.ts';
import type { Building, Trip, Vec } from './types.ts';
import { lengthOf, onWheels, type Route } from './ways.ts';

/**
 * Carriers. Whoever makes something takes it to a storage building, and whoever uses or sells something gets it from
 * one: over a path in a basket, over a road with a handcart, and over rails with a mine cart. Trains only go from one
 * station to another.
 */

type Haul = NonNullable<Level['haul']>;
type Train = NonNullable<Level['train']>;

/** Seconds a train waits until there's more to take. */
const DEPARTS = 45;
/** Seconds until somebody with nothing to do looks around again. */
const LOOKS = 0.4;
/** Who looked last when. */
const looked = new WeakMap<Building, number>();

/** Something a building would like to have more of. */
interface Want {
	id: GoodId;
	/** What it would like to have there, and what there is, or on its way. */
	most: number;
	have: number;
	/** How much may be taken from storage for it. */
	spare: number;
}

/** What it would like to have there of everything it uses or sells. */
export function wantsOf(sim: Sim, b: Building): Bag {
	const level = sim.level(b);
	const wants: Bag = {};
	for (const [id, n] of entries(needsOf(level))) {
		const each = level.produces?.uses?.[id] ? level.produces.every : (level.runs?.every ?? 1);
		wants[id] = Math.ceil(n * Math.max(BATCHES, RESERVE / each));
	}
	if (level.trade && b.sells) wants[b.sells] = shelfOf(b, level.trade);
	return wants;
}

/** What it has that belongs in storage. */
function readyIn(sim: Sim, b: Building): Bag {
	const ready: Bag = {};
	const made = sim.stockOf(b);
	if (made && b.stock >= 1) ready[made] = Math.floor(b.stock);
	if (sim.level(b).stores) return ready;
	const wants = wantsOf(sim, b);
	for (const [id, n] of entries(b.goods ?? {})) if (!wants[id] && n >= 1) ready[id] = Math.floor(n);
	return ready;
}

function wanted(sim: Sim, b: Building): Want[] {
	const { stores, lift } = sim.level(b);
	const coming = (id: ResourceId) => (b.trips ?? []).reduce((sum, t) => sum + (t?.fetch === id ? (t.back ? (t.load[id] ?? 0) : t.room) : 0), 0);
	const want = (id: GoodId, most: number, spare: number): Want => ({ id, most, spare, have: (b.goods?.[id] ?? 0) + coming(id) });
	if (lift) return [];
	// The bottom of a lift: some of everything that may go up. The other half is for what's brought there straight from the mines.
	if (stores) return GOODS.filter((id) => !b.stays?.includes(id)).map((id) => want(id, stores[id]! / 2, sim.stores[id] - (b.goods?.[id] ?? 0)));
	const { trade } = sim.level(b);
	return (entries(wantsOf(sim, b)) as [GoodId, number][]).map(([id, most]) => want(id, most, trade ? sim.forSale(id) - (b.keep ?? 0) : sim.stores[id]));
}

const total = (bag: Bag) => entries(bag).reduce((sum, [id, n]) => sum + (isGood(id) ? n : 0), 0);

/** The best way for something: most of it moved in the least time. */
function best(routes: Route[], moves: (r: Route) => number): Route | undefined {
	let top: { route: Route; score: number } | undefined;
	for (const route of routes) {
		const n = moves(route);
		const score = n / route.seconds;
		if (n >= 1 && score > (top?.score ?? 0)) top = { route, score };
	}
	return top?.route;
}

/** As much of a load as fits in a storage building. */
const fitting = (sim: Sim, load: Bag, depot: Building) => entries(load).reduce((sum, [id, n]) => sum + (isGood(id) ? Math.min(n, sim.roomIn(depot, id)) : n), 0);

/** Puts something on the barrow, as far as there's room for it here and where it's going. Coins don't weigh anything. */
function take(sim: Sim, b: Building, ready: Bag, depot: Building, room: number): Bag {
	const load: Bag = {};
	for (const [id, there] of entries(ready).sort((x, y) => y[1] - x[1])) {
		const n = isGood(id) ? Math.min(there, room, Math.floor(sim.roomIn(depot, id))) : there;
		if (n < 1) continue;
		load[id] = n;
		if (isGood(id)) room -= n;
		if (id === sim.stockOf(b)) b.stock -= n;
		else b.goods![id]! -= n;
	}
	return load;
}

/** Sends a carrier out, if there's enough to bring or something to fetch, and a way to a storage building for it. */
function setOff(sim: Sim, b: Building, { load, carriers }: Haul): Trip | null {
	const ready = readyIn(sim, b);
	const wants = wanted(sim, b).filter((w) => w.spare >= 1 && w.have < w.most);
	if (!wants.length && !entries(ready).length) return null;
	const routes = sim.ways.from(b);
	if (!routes.length) return null;
	const roomOn = (r: Route) => load * r.way.load;

	// Whatever it's shortest of. Not for a handful, unless it's nearly out of it.
	const fetches = wants
		.sort((x, y) => x.have / x.most - y.have / y.most)
		.map((want) => {
			const amount = (r: Route) => Math.min(roomOn(r), want.most - want.have, want.spare, r.to.goods?.[want.id] ?? 0);
			const route = best(routes, amount);
			return route && (want.most - want.have >= Math.min(roomOn(route), want.most / 2) || want.have < want.most / 4) ? { want, route } : undefined;
		})
		.find((f) => f);

	const amount = total(ready);
	const bring = best(routes, (r) => Math.min(roomOn(r), fitting(sim, ready, r.to)));
	const enough = bring && (amount >= Math.min(roomOn(bring), (sim.level(b).produces?.holds ?? Infinity) / carriers) || (b.rest ?? 0) >= PATIENCE);
	// Fetching goes first, unless that leaves what's made here standing around.
	const route = fetches && (!enough || fitting(sim, ready, fetches.route.to) >= 1) ? fetches.route : enough ? bring : undefined;
	if (!route) return null;
	const room = roomOn(route);
	b.rest = 0;
	return {
		to: route.to.id, seconds: route.seconds, left: route.seconds, room, rank: route.way.rank,
		load: take(sim, b, ready, route.to, room),
		...(route === fetches?.route ? { fetch: fetches.want.id } : {})
	};
}

/** Its carriers go back and forth. Whoever is on the way always finishes the trip, but nobody sets off in the dark. */
export function stepHaul(sim: Sim, b: Building, haul: Haul, dt: number) {
	const trips = (b.trips ??= []);
	while (trips.length < haul.carriers) trips.push(null);
	b.rest = (b.rest ?? 0) + dt;
	const idle = trips.some((t) => !t);
	const ready = idle && sim.time - (looked.get(b) ?? -LOOKS) >= LOOKS && sim.attended(b);
	if (ready) looked.set(b, sim.time);
	travel(sim, b, trips, dt, () => (ready ? setOff(sim, b, haul) : null));
}

/** Everybody gets on with their trip; whoever is in asks `next` what to do. */
function travel(sim: Sim, b: Building, trips: (Trip | null)[], dt: number, next: () => Trip | null) {
	for (let i = 0; i < trips.length; i++) {
		let left = dt;
		for (;;) {
			const trip = (trips[i] ??= next());
			if (!trip) break;
			if (trip.left > left) {
				trip.left -= left;
				break;
			}
			left -= trip.left;
			if (trip.back) {
				unload(sim, b, trip);
				trips[i] = null;
			} else {
				swap(sim, b, trip);
				trip.back = true;
				trip.left = trip.seconds;
			}
		}
	}
}

/** At the storage building: puts down what fits and picks up what's needed. */
function swap(sim: Sim, b: Building, trip: Trip) {
	const depot = sim.find(trip.to);
	if (!depot || !sim.isDepot(depot)) return;
	const stored: Bag = {};
	for (const [id, n] of entries(trip.load)) {
		const fits = isGood(id) ? Math.min(n, sim.roomIn(depot, id)) : n;
		if (!fits) continue;
		if (isGood(id)) sim.shift(depot, id, fits);
		else sim.gain({ [id]: fits });
		trip.load[id] = n - fits;
		stored[id] = fits;
	}
	if (entries(stored).length) sim.emit({ type: 'stored', building: depot, from: b, bag: stored });
	if (!trip.fetch) return;
	const { trade } = sim.level(b);
	const spare = trade ? sim.forSale(trip.fetch) - (b.keep ?? 0) : Infinity;
	const taken = Math.floor(Math.min(trip.room - total(trip.load), depot.goods?.[trip.fetch] ?? 0, spare));
	if (taken < 1) return;
	sim.shift(depot, trip.fetch, -taken);
	if (trade && sim.left) sim.left[trip.fetch] -= taken;
	addBag(trip.load, { [trip.fetch]: taken });
}

/** Back at work: what it uses goes on the pile, what couldn't be put anywhere goes back to where it came from. */
function unload(sim: Sim, b: Building, trip: Trip) {
	for (const [id, n] of entries(trip.load)) {
		if (id === sim.stockOf(b)) b.stock += n;
		else b.goods = { ...b.goods, [id]: (b.goods?.[id] ?? 0) + n };
	}
}

/* ---- Trains ---- */

const RAILS = 3;

/** Goes to the closest station that has room, with some of everything that's here. */
function depart(sim: Sim, b: Building, { load }: Train, speed: number): Trip | null {
	const route = sim.ways
		.from(b)
		.filter((r) => r.way.rank >= RAILS && sim.level(r.to).train && !r.to.sends)
		.find((r) => fitting(sim, b.goods ?? {}, r.to) >= 1);
	if (!route) return null;
	const taken = share(load, GOODS.map((id) => ({ id, n: Math.floor(Math.min(b.goods?.[id] ?? 0, sim.roomIn(route.to, id))) })));
	const n = total(taken);
	if (!n || (n < load && (b.rest ?? 0) < DEPARTS)) return null;
	for (const [id, amount] of entries(taken)) sim.shift(b, id as GoodId, -amount);
	b.rest = 0;
	const seconds = LOADING + route.points.length / speed;
	return { to: route.to.id, seconds, left: seconds, room: load, rank: RAILS, load: taken };
}

export function stepTrain(sim: Sim, b: Building, train: Train, dt: number) {
	const trips = (b.trips ??= [null]);
	b.rest = (b.rest ?? 0) + dt;
	travel(sim, b, trips, dt, () => (b.sends && sim.attended(b) ? depart(sim, b, train, train.speed) : null));
}

/** An equal share of everything. What a small pile leaves over is shared by the others. */
export function share(load: number, piles: { id: GoodId; n: number }[]): Bag {
	const taken: Bag = {};
	const some = piles.filter(({ n }) => n >= 1).sort((x, y) => x.n - y.n);
	some.forEach(({ id, n }, i) => {
		taken[id] = Math.min(n, Math.ceil(load / (some.length - i)));
		load -= taken[id];
	});
	return Object.fromEntries(entries(taken));
}

/* ---- For whoever wants to know ---- */

/** Has to bring or fetch something, and there's no way to any storage building. */
export const isCutOff = (sim: Sim, b: Building) => !!sim.level(b).haul && !sim.ways.from(b).length;

/** There's no storage building it can get to that has room for this. */
export const noRoomFor = (sim: Sim, b: Building, id: GoodId) => !sim.ways.from(b).some((r) => sim.roomIn(r.to, id) >= 1);

/** None of the storage buildings it can get to has any of this. */
export const isApart = (sim: Sim, b: Building, id: GoodId) => !sim.ways.from(b).some((r) => (r.to.goods?.[id] ?? 0) >= 1);

/** Tiles between a wall and whoever stands at the door. */
const DOORSTEP = 0.2;

/** Right outside a building, on the side of a point. */
function doorOf(b: Building, { x, y }: Vec): Vec {
	const size = sizeOf(b);
	const wall = { x: Math.min(b.x + size, Math.max(b.x, x)), y: Math.min(b.y + size, Math.max(b.y, y)) };
	const far = Math.hypot(x - wall.x, y - wall.y) || 1;
	return { x: wall.x + ((x - wall.x) / far) * DOORSTEP, y: wall.y + ((y - wall.y) / far) * DOORSTEP };
}

/** The way somebody takes on a trip, and how many tiles a second they make. On foot it's from door to door, carts stay on the rails. */
export function wayOf(sim: Sim, b: Building, trip: Trip): { points: Vec[]; speed: number } {
	const to = sim.find(trip.to) ?? b;
	const route = sim.ways.route(b, trip.to, trip.rank);
	const tiles = route?.points ?? [];
	const points = tiles.length && trip.rank >= RAILS ? tiles : [doorOf(b, tiles[0] ?? centerOf(to)), ...tiles, doorOf(to, tiles[tiles.length - 1] ?? centerOf(b))];
	// The way was taken away behind their back: straight across the grass then, in the same time.
	const [a, c] = [points[0], points[points.length - 1]];
	return { points, speed: (route && (sim.level(b).train?.speed ?? route.way.speed)) ?? Math.hypot(c.x - a.x, c.y - a.y) / Math.max(1, trip.seconds - LOADING) };
}

/** How many tiles of its way somebody has behind them by now, or still ahead of them on the way back. */
export function progress(trip: Trip, length: number, speed: number): number {
	const gone = trip.seconds - trip.left;
	return Math.min(length, Math.max(0, trip.back ? length - gone * speed : (gone - LOADING) * speed));
}

/** Tiles between the wheels of an engine or a wagon. */
const BOGIES = 0.5;

/** Where a train is, and which way it's pointing; or what's this many tiles behind the engine, like its wagons. It pulls them there and pushes them back. */
export function whereabouts(sim: Sim, b: Building, trip: Trip, behind = 0): Vec & { dx: number; dy: number } {
	const { points, speed } = wayOf(sim, b, trip);
	return onWheels(points, Math.max(0, progress(trip, lengthOf(points), speed) - behind), BOGIES);
}
