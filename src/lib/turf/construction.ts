import { belongs, buildingDef, inRows, levelDef, sizeAt, type BuildingId } from './buildings.ts';
import { BARE, MOVE_TIME, REBUILD, REBUILD_TIME, REFUND, RUSH_PRICE, RUSH_WORKERS } from './config.ts';
import { isPlanned, sizeOf } from './grid.ts';
import { paceOf } from './labour.ts';
import { SEAMS } from './land.ts';
import { propDef } from './props.ts';
import { addBag, entries, scaleBag, type Bag } from './resources.ts';
import type { Refusal, Sim } from './sim.ts';
import type { Building, Prop, Vec } from './types.ts';

/** Everything about putting up, improving, moving and taking down buildings. All of that is work, and work is done by workers. */

/* ---- Something new ---- */

/** Whether another one may be built, wherever it goes. Not whether there's anyone to run it. */
export function canBuild(sim: Sim, type: BuildingId): Refusal {
	const { on, opens, fixed } = buildingDef(type);
	const { from, cost } = levelDef(type, 1)!;
	if (fixed || !belongs(type, sim.state.type)) return 'No such thing';
	if (from > sim.base.level) return `Needs level ${from}`;
	if (opens && sim.base.wayTo(opens)) return 'There is one already';
	if (on && !freeSeams(sim, type).length) return SEAMS[on].name;
	return sim.affords(cost) ? null : 'Too expensive';
}

/** Where a mine like this could go right now. */
export const freeSeams = (sim: Sim, type: BuildingId) => sim.grid.seams.filter((s) => s.seam === buildingDef(type).on && sim.grid.fits(type, SEAMS[s.seam].size, s.x, s.y));

/** Whether it fits here; it can't be dropped on top of an enemy. */
export const canPlace = (sim: Sim, type: BuildingId, x: number, y: number, moving?: Building) => isFree(sim, type, moving ? sizeOf(moving) : sizeAt(type, 1), x, y, moving);

function isFree(sim: Sim, type: BuildingId, size: number, x: number, y: number, ignore?: Building, grows = false): boolean {
	if (!sim.grid.fits(type, size, x, y, ignore, grows)) return false;
	return !sim.units.some((u) => u.x > x - 0.3 && u.y > y - 0.3 && u.x < x + size + 0.3 && u.y < y + size + 0.3);
}

/** Marks out a building in every place it can go, as long as there's something to pay for it with. Returns how many that was. */
export function build(sim: Sim, type: BuildingId, places: Vec[]): number {
	const { cost, seconds, hp } = levelDef(type, 1)!;
	let last: Building | undefined;
	let count = 0;
	for (const { x, y } of places) {
		if (canBuild(sim, type) || !canPlace(sim, type, x, y)) continue;
		sim.pay(cost);
		const building: Building = { id: sim.base.id(), type, x, y, level: 1, hp: hp * BARE, stock: 0, work: 0 };
		const there = sim.grid.building(x, y);
		if (there) {
			building.under = { type: there.type, level: there.level };
			sim.state.buildings = sim.state.buildings.filter((b) => b !== there);
		}
		sim.state.buildings.push(building);
		order(sim, building, seconds);
		// Before the next one: they can't be on top of each other.
		sim.remap();
		last = building;
		count++;
	}
	if (last) {
		sim.changed();
		sim.emit({ type: 'placed', building: last });
	}
	return count;
}

/** The tiles of a row from one to another: straight ahead first, and then around the corner. */
export function rowOf(from: Vec, to: Vec): Vec[] {
	const row: Vec[] = [];
	const [dx, dy] = [Math.sign(to.x - from.x), Math.sign(to.y - from.y)];
	const first = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y);
	const at = { ...from };
	row.push({ ...at });
	const alongX = () => {
		while (at.x !== to.x) row.push({ ...at, x: (at.x += dx) });
	};
	const alongY = () => {
		while (at.y !== to.y) row.push({ ...at, y: (at.y += dy) });
	};
	if (first) (alongX(), alongY());
	else (alongY(), alongX());
	return row;
}

export type Axis = 'x' | 'y';

/** Everything of the same type in a straight line through a building, without a gap. */
export function rowThrough(sim: Sim, b: Building, axis: Axis): Building[] {
	const along = (step: number) => {
		const found: Building[] = [];
		for (let i = step; ; i += step) {
			const next = sim.grid.building(b.x + (axis === 'x' ? i : 0), b.y + (axis === 'y' ? i : 0));
			if (next?.type !== b.type) return found;
			found.push(next);
		}
	};
	return [...along(-1).reverse(), b, ...along(1)];
}

/** The ways a row can go through a building, the longest first. Only what's built in rows is in one. */
export function rowsThrough(sim: Sim, b: Building): Axis[] {
	if (!inRows(b.type)) return [];
	const length = (axis: Axis) => rowThrough(sim, b, axis).length;
	return (['x', 'y'] as const).filter((axis) => length(axis) > 1).sort((p, q) => length(q) - length(p));
}

/** Everything of the same type in a straight line from a building up to a place, over any gaps. Nothing if that's not in line with it. */
export function rowTo(sim: Sim, b: Building, { x, y }: Vec): Building[] {
	if (!inRows(b.type) || (b.x !== x && b.y !== y)) return [];
	return rowOf({ x: b.x, y: b.y }, { x, y }).flatMap((at) => sim.grid.building(at.x, at.y) ?? []).filter((o) => o.type === b.type);
}

/** Puts a building at the end of the queue for workers. */
function order(sim: Sim, b: Building, seconds: number) {
	b.work = b.span = seconds;
	b.turn = sim.base.id();
	delete b.begun;
	delete b.rush;
}

/* ---- Moving ---- */

/** Seconds it takes to move a building; nothing while it's only marked out. */
export const moveTime = (sim: Sim, b: Building) => (isPlanned(b) ? 0 : Math.ceil(sim.level(b).seconds * MOVE_TIME));

export function canMove(b: Building): Refusal {
	if (buildingDef(b.type).rooted) return 'It has to be here';
	if (b.ruined) return 'Rebuild it first';
	return b.work > 0 && (!isPlanned(b) || b.under) ? 'Finish the work on it first' : null;
}

/** It's in its new place at once, but workers have to put it back together there. */
export function move(sim: Sim, b: Building, x: number, y: number): Refusal {
	const refusal = canMove(b);
	if (refusal) return refusal;
	if (!canPlace(sim, b.type, x, y, b)) return 'No room there';
	// Only what's new can go on top of something else.
	if (sim.grid.building(x, y) && sim.grid.building(x, y) !== b) return 'No room there';
	if (b.x === x && b.y === y) return null;
	const from = { x: b.x, y: b.y };
	const time = moveTime(sim, b);
	Object.assign(b, { x, y });
	if (time) {
		order(sim, b, time);
		b.moved = from;
	}
	sim.changed();
	sim.emit({ type: 'placed', building: b });
	return null;
}

/* ---- Getting better ---- */

export function canUpgrade(sim: Sim, b: Building): Refusal {
	const next = levelDef(b.type, b.level + 1);
	if (!next) return 'No such thing';
	if (b.work > 0) return 'Already being worked on';
	if (next.from > sim.base.level) return `Needs level ${next.from}`;
	if (!spaceFor(sim, b)) return 'No room around it';
	return sim.affords(next.cost) ? null : 'Too expensive';
}

/**
 * Where a building will stand once it's a level better. That may take more tiles than it has now, on
 * whichever side they're free: undefined if there's none.
 */
export function spaceFor(sim: Sim, b: Building): (Vec & { size: number }) | undefined {
	const now = sizeOf(b);
	const size = Math.max(now, sizeAt(b.type, b.level + 1));
	const places = Array.from({ length: (size - now + 1) ** 2 }, (_, i) => ({ x: b.x - (i % (size - now + 1)), y: b.y - Math.floor(i / (size - now + 1)), size }));
	if (size === now) return places[0];
	// Where it's in the way of as little path as possible, and moves up as little as possible.
	const cost = (p: Vec) => pathsUnder(sim, { ...p, size }).length * 10 - p.x - p.y;
	return places.filter((p) => isFree(sim, b.type, size, p.x, p.y, b, true)).sort((p, q) => cost(p) - cost(q))[0];
}

/** Paths, roads and rails on a square of tiles. */
function pathsUnder(sim: Sim, { x, y, size }: Vec & { size: number }): Building[] {
	const tiles = Array.from({ length: size ** 2 }, (_, i) => sim.grid.building(x + (i % size), y + Math.floor(i / size)));
	return tiles.filter((b): b is Building => !!b && !!sim.level(b).way);
}

export function upgrade(sim: Sim, b: Building): Refusal {
	const refusal = b.ruined ? 'Rebuild it first' : canUpgrade(sim, b);
	if (refusal) return refusal;
	const next = levelDef(b.type, b.level + 1)!;
	const { x, y, size } = spaceFor(sim, b)!;
	sim.pay(next.cost);
	b.next = b.level + 1;
	// The extra room is taken from now on, or somebody might build there before it's done.
	if (size > sizeOf(b)) {
		for (const path of pathsUnder(sim, { x, y, size })) remove(sim, path);
		Object.assign(b, { was: { x: b.x, y: b.y, size: sizeOf(b) }, x, y, size });
	}
	order(sim, b, next.seconds);
	sim.changed();
	return null;
}

/** All buildings of this type and level. */
export const alike = (sim: Sim, b: Building) => sim.state.buildings.filter((o) => o.type === b.type && o.level === b.level && !o.ruined && !o.work);

/** Whichever of these are behind: the ones that can be improved, at the lowest level there is among them. */
export function behind(all: Building[]): Building[] {
	const able = all.filter((b) => !b.ruined && !b.work && levelDef(b.type, b.level + 1));
	const least = Math.min(...able.map((b) => b.level));
	return able.filter((b) => b.level === least);
}

/** Upgrades as many of these as can be paid for. */
export const upgradeAll = (sim: Sim, all: Building[]) => all.filter((b) => !upgrade(sim, b)).length;

/* ---- Calling it off ---- */

/** Work on a building that can be called off. A repair can't: there'd be nothing to go back to but the wreck. */
export type Task = 'build' | 'upgrade' | 'move';

export function taskOn(b: Building): Task | null {
	if (b.work <= 0 || b.ruined || b.mends) return null;
	return b.next ? 'upgrade' : b.moved ? 'move' : 'build';
}

/** What calling it off gives back: everything if nobody started yet, otherwise part of it. */
export const givesBack = (b: Building, task: Task): Bag => (task === 'build' ? refund(b) : leftover(b));

export function canCallOff(sim: Sim, b: Building, task: Task): Refusal {
	if (taskOn(b) !== task) return "It's finished already";
	if (task === 'build') return canRemove(sim, b);
	const there = b.moved && sim.grid.building(b.moved.x, b.moved.y);
	return b.moved && ((there && there !== b) || !canPlace(sim, b.type, b.moved.x, b.moved.y, b)) ? 'Something is in its old place' : null;
}

/** `task` is what the player saw being done: by now it may be finished, and then it stays. */
export function callOff(sim: Sim, b: Building, task: Task): Refusal {
	const refusal = canCallOff(sim, b, task);
	if (refusal) return refusal;
	if (task === 'build') return remove(sim, b);
	sim.gain(leftover(b));
	if (b.moved) Object.assign(b, { x: b.moved.x, y: b.moved.y });
	stopWork(b);
	sim.changed();
	if (task === 'move') sim.emit({ type: 'placed', building: b });
	return null;
}

/** What can be saved of an upgrade that's called off. */
const leftover = (b: Building): Bag => (b.next ? scaleBag(levelDef(b.type, b.next)!.cost, b.begun ? REFUND : 1) : {});

function stopWork(b: Building) {
	// An upgrade that isn't going to happen gives back the room it was to take.
	if (b.was) Object.assign(b, b.was);
	settleSize(b);
	b.work = 0;
	for (const key of ['span', 'begun', 'turn', 'next', 'moved', 'mends', 'rush', 'under'] as const) delete b[key];
}

/** Its size only needs keeping while it's not the one that goes with its level. */
function settleSize(b: Building) {
	delete b.was;
	if (b.size === sizeAt(b.type, b.level)) delete b.size;
}

/* ---- Going faster ---- */

/** What the work that's being done on a building costs, or would cost if moving weren't free. */
function worth(sim: Sim, b: Building): Bag {
	const { cost } = sim.level(b);
	if (b.next) return levelDef(b.type, b.next)!.cost;
	if (b.moved) return scaleBag(cost, MOVE_TIME);
	return b.mends ? rebuildCost(sim, b) : cost;
}

/** What it costs to speed up the work on a building: less and less, as there's less of it left. */
export function rushCost(sim: Sim, b: Building): Bag {
	const { coins, food } = worth(sim, b);
	const share = RUSH_PRICE * Math.min(1, b.work / (b.span || 1));
	const part = (n: number) => Math.max(1, Math.ceil(n * share - 1e-6));
	// Some things cost neither. Nobody hurries for nothing, though.
	return { ...((coins || !food) && { coins: part(coins ?? 0) }), ...(food && { food: part(food) }) };
}

/** Whether there's anyone left to help out on a job, after those who are on it and on the ones before it. */
export function canHelp(sim: Sim, b: Building) {
	const { total, jobs } = sim.labour;
	const at = jobs.findIndex((j) => j.thing === b);
	return at >= 0 && total - jobs.slice(0, at + 1).reduce((sum, j) => sum + j.hands, 0) >= RUSH_WORKERS;
}

export function canRush(sim: Sim, b: Building): Refusal {
	if (b.work <= 0) return 'Nobody is working on it';
	if (b.rush) return "It can't go any faster";
	if (!canHelp(sim, b)) return 'Needs another worker';
	return sim.affords(rushCost(sim, b)) ? null : 'Too expensive';
}

/** Pays for the work on a building to go faster. With fewer workers than that takes, it doesn't go as fast. */
export function rush(sim: Sim, b: Building): Refusal {
	const refusal = canRush(sim, b);
	if (refusal) return refusal;
	sim.pay(rushCost(sim, b));
	b.rush = true;
	sim.assign();
	sim.emit({ type: 'rushed', building: b });
	return null;
}

/** Moves a job to the front of the queue. */
export function hurry(sim: Sim, thing: Building | Prop) {
	if (thing.turn === undefined) return;
	thing.turn = Math.min(...sim.labour.jobs.map((j) => j.thing.turn ?? 0)) - 1;
	sim.changed();
}

/* ---- Taking down ---- */

/** Everything that went into a building so far. */
const spentOn = (b: Building) => buildingDef(b.type).levels.slice(0, b.level).reduce<Bag>((sum, l) => addBag(sum, l.cost), {});

/** What removing it gives back: all of it while it's only marked out. */
export function refund(b: Building): Bag {
	if (isPlanned(b)) return levelDef(b.type, b.level)!.cost;
	return addBag(scaleBag(spentOn(b), b.ruined ? REFUND / 2 : REFUND), leftover(b));
}

export function canRemove(sim: Sim, b: Building): Refusal {
	const { fixed, opens } = buildingDef(b.type);
	if (fixed) return 'You live here';
	return opens && sim.base.at(opens) ? 'There are people down there' : null;
}

export function remove(sim: Sim, b: Building): Refusal {
	const refusal = canRemove(sim, b);
	if (refusal) return refusal;
	const { state } = sim;
	state.buildings = state.buildings.filter((other) => other !== b);
	// What it was going to replace is still there.
	if (b.under) state.buildings.push({ id: b.id, ...b.under, x: b.x, y: b.y, hp: levelDef(b.under.type, b.under.level)!.hp, stock: 0, work: 0 });
	// What's in it is yours too, as far as there's room elsewhere.
	const left: Bag = { ...b.goods };
	const made = sim.stockOf(b);
	if (made) addBag(left, { [made]: b.stock });
	for (const trip of b.trips ?? []) if (trip) addBag(left, trip.load);
	sim.guns.delete(b.id);
	sim.changed();
	sim.gain(addBag(Object.fromEntries(entries(left).map(([id, n]) => [id, Math.floor(n)])), refund(b)));
	sim.emit({ type: 'removed', building: b });
	return null;
}

/* ---- Wrecks ---- */

export const rebuildCost = (sim: Sim, b: Building): Bag => scaleBag(sim.level(b).cost, REBUILD);
/** Seconds it takes to put a wreck back up. */
export const rebuildTime = (sim: Sim, b: Building) => Math.ceil(sim.level(b).seconds * REBUILD_TIME);

/** It stays a wreck until workers get to it. */
export function rebuild(sim: Sim, b: Building): Refusal {
	if (!b.ruined) return null;
	if (b.work > 0) return 'Already waiting for workers';
	const cost = rebuildCost(sim, b);
	if (!sim.affords(cost)) return 'Too expensive';
	sim.pay(cost);
	order(sim, b, Math.max(1, rebuildTime(sim, b)));
	b.mends = true;
	sim.changed();
	return null;
}

/** Rebuilds as many wrecks as there's money for, cheapest first. */
export function rebuildAll(sim: Sim) {
	const total = (b: Building) => entries(rebuildCost(sim, b)).reduce((sum, [, n]) => sum + n, 0);
	const ruins = sim.state.buildings.filter((b) => b.ruined && !b.work).sort((a, b) => total(a) - total(b));
	return ruins.filter((b) => !rebuild(sim, b)).length;
}

export function wreck(sim: Sim, b: Building) {
	sim.gain(leftover(b));
	stopWork(b);
	b.hp = 0;
	b.ruined = true;
	b.stock = 0;
	// Whoever was out with a barrow has nothing to come back to.
	delete b.trips;
	sim.changed();
	sim.emit({ type: 'wrecked', building: b });
}

/** Puts a wreck back up at once, for nothing. */
export function patchUp(sim: Sim, b: Building) {
	stopWork(b);
	delete b.ruined;
	b.hp = sim.level(b).hp / 2;
}

/* ---- Clearing ---- */

/** Sends a worker to clear something, as soon as one is free. */
export function clear(sim: Sim, prop: Prop) {
	prop.work ??= propDef(prop.type).seconds;
	prop.turn = sim.base.id();
	sim.changed();
}

/** Leaves it for now. What's been chopped stays chopped. */
export function stopClearing(sim: Sim, prop: Prop) {
	delete prop.turn;
	sim.changed();
}

function cleared(sim: Sim, prop: Prop) {
	sim.state.props = sim.state.props.filter((p) => p !== prop);
	const bag = { ...propDef(prop.type).yields };
	sim.gain(bag);
	sim.remap();
	sim.emit({ type: 'cleared', prop });
	sim.emit({ type: 'gained', x: prop.x + 0.5, y: prop.y + 0.5, bag });
}

/* ---- The work itself ---- */

/** Everyone with a job gets on with it. */
export function stepWork(sim: Sim, dt: number) {
	sim.assign();
	for (const job of sim.labour.jobs) {
		const { thing, hands } = job;
		if (!hands) continue;
		if ('level' in thing && !thing.begun) begin(sim, thing);
		const done = Math.min(thing.work ?? 0, dt * paceOf(job, hands));
		thing.work = (thing.work ?? 0) - done;
		// Added bit by bit, so that what enemies do to it in the meantime counts.
		if ('level' in thing && !thing.next && !thing.moved) thing.hp = Math.min(sim.level(thing).hp, thing.hp + (sim.level(thing).hp * (1 - BARE) * done) / (thing.span || 1));
		if (thing.work > 1e-6) continue;
		if ('level' in thing) finish(sim, thing);
		else cleared(sim, thing);
	}
}

/** The first worker arrives: a plan becomes a building site, a wreck a repair. */
function begin(sim: Sim, b: Building) {
	b.begun = true;
	if (!b.next && !b.moved) b.hp = sim.level(b).hp * BARE;
	delete b.ruined;
	sim.remap();
	sim.emit({ type: 'started', building: b });
}

function finish(sim: Sim, b: Building) {
	const before = sim.level(b).hp;
	if (b.next) {
		b.level = b.next;
		b.hp += sim.level(b).hp - before;
		settleSize(b);
	}
	stopWork(b);
	if (sim.level(b).hp - b.hp < 1) b.hp = sim.level(b).hp;
	sim.remap();
	sim.emit({ type: 'finished', building: b });
	const { opens } = buildingDef(b.type);
	if (opens) sim.base.discover(opens);
}
