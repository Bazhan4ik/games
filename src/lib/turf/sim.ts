import type { Base } from './base.ts';
import { belongs, buildingDef, levelDef, sizeAt, type BuildingId, type Level } from './buildings.ts';
import { stepFight } from './combat.ts';
import { BARE, BATCHES, CALM, CARRY_SPEED, LOADING, LOOTED, MAX_BOOST, MEND, MOVE_TIME, PATH_SPEED, REBUILD, REBUILD_TIME, REFUND, RUSH_PRICE, RUSH_SPEED, RUSH_WORKERS, TRUCE } from './config.ts';
import { centerOf, distanceTo, distanceToNest, Grid, isPlanned, sizeOf } from './grid.ts';
import { owns, SEAMS } from './land.ts';
import { FIRST_PARTY, insideOf, middleOfNest, MOST_ABOUT, MOST_OUT, nestDef, nestHp, party, rankOf, toughness } from './nests.ts';
import { stepNature } from './nature.ts';
import { findPath } from './path.ts';
import { propDef } from './props.ts';
import { seeded, type Random } from './random.ts';
import { addBag, canAfford, emptyStores, entries, HAULED, RESOURCE_IDS, RESOURCES, scaleBag, type Bag, type ResourceId, type Stores } from './resources.ts';
import type { Building, Gun, Job, Labour, Nest, Plot, Prop, Shot, SimEvent, Trip, Unit, Vec, World } from './types.ts';
import { unitDef, type UnitId } from './units.ts';
import { canReach, priceOf, surveyOf, worldDef } from './worlds/index.ts';

/** Seconds of work that get done in a second, with this many workers on it. */
const pace = ({ thing, needs }: Job, hands: number) => (hands / needs) * ('rush' in thing ? RUSH_SPEED : 1);

/** Seconds until a job is done, at the speed it's going. */
export const timeLeft = (job: Job) => (job.thing.work ?? 0) / pace(job, Math.max(1, job.hands));

/** The time to show on a job. Speeding one up doesn't take anything off: its clock just runs that much faster. */
export const clockOf = (job: Job) => timeLeft(job) * ('rush' in job.thing ? RUSH_SPEED : 1);

/** Weapons at rest point down-right, where they're best seen from the side. */
export const IDLE_ANGLE = 0.12;

type Trade = NonNullable<Level['trade']>;
type Haul = NonNullable<Level['haul']>;

/** The way from one building to another: where somebody is after how many seconds. */
export interface Route {
	points: (Vec & { t: number })[];
	seconds: number;
}

/** Why something can't be done; null means it can. The player sees that it can't, and works out why. */
export type Refusal = string | null;

/** Nobody needs to hear about these when they come back. */
const ROUTINE: SimEvent['type'][] = ['sold', 'sprouted'];

/**
 * What there is to spend in a world, as one thing to read from and write to: what's shared by all of them,
 * and what's too heavy for that. How much there is of that follows from what's in storage here, see `#assign`.
 */
function storesFor(shared: Stores): Stores {
	const stores = emptyStores();
	for (const id of RESOURCE_IDS) {
		if (!RESOURCES[id].hauled) Object.defineProperty(stores, id, { enumerable: true, get: () => shared[id], set: (n: number) => (shared[id] = n) });
	}
	return stores;
}

/**
 * One world: its rules and state, no drawing, no DOM. `step` moves time along and the other public methods are
 * what the player can do there. What happens is reported through `events`. All worlds together are a `Base`.
 */
export class Sim {
	base: Base;
	state: World;
	stores: Stores;
	grid = new Grid();
	/** For what's left to chance. */
	random: Random;
	shots: Shot[] = [];
	guns = new Map<number, Gun>();
	/** Who is doing what right now. Worked out anew on every step and after every action. */
	labour: Labour = { total: 0, posts: 0, manned: new Set(), staffed: new Set(), crew: 0, jobs: [], building: 0, spare: 0 };
	/** Seconds this session has been running. */
	time = 0;
	/** How many more enemies may look for a way this step, so that a crowd doesn't do it all at once. */
	searches = 0;
	/** When each building was last hit. */
	#struck = new Map<number, number>();
	#events: SimEvent[] = [];
	/** While you're away: what's left of what there was when you went. Nothing else is for sale until you're back, except for what nobody has to collect. */
	#left: Stores | null = null;
	/** Ways between buildings, as long as nothing on the map changes. */
	#routes = new Map<string, Route>();
	#routesFor = -1;

	constructor(base: Base, state: World) {
		this.base = base;
		this.state = state;
		this.stores = storesFor(base.save.stores);
		this.random = seeded(base.save.seed ^ base.save.nextId);
		this.#remap();
		this.#assign();
	}

	#remap = () => this.grid.rebuild(this.state, this.base.save.seed);

	emit(event: SimEvent) {
		if (this.base.quiet && ROUTINE.includes(event.type)) return;
		this.#events.push(event);
	}

	/** Everything that happened since the last call. */
	drain(): SimEvent[] {
		const events = this.#events;
		this.#events = [];
		return events;
	}

	/* ---- Looking things up ---- */

	/** What this world is all about: at home that's the House. */
	get heart(): Building {
		const { heart } = worldDef(this.state.type);
		return this.state.buildings.find((b) => b.type === heart)!;
	}

	get units() {
		return this.state.units;
	}

	set units(units: Unit[]) {
		this.state.units = units;
	}

	nest(id: number | null | undefined): Nest | undefined {
		return this.state.nests.find((n) => n.id === id);
	}

	find(id: number | null): Building | undefined {
		return id === null ? undefined : this.state.buildings.find((b) => b.id === id);
	}

	level(b: Building): Level {
		return levelDef(b.type, b.level)!;
	}

	/** In working order. An upgrade that's still waiting for workers doesn't stop a building. */
	works(b: Building) {
		return !b.ruined && (b.work <= 0 || (b.next !== undefined && !b.begun));
	}

	/** Has its workers there. Without them a building stands there and does nothing. */
	staffed(b: Building) {
		return !this.level(b).crew || this.labour.staffed.has(b);
	}

	/** Has workers of its own, though they may be off on a job. */
	manned(b: Building) {
		return !this.level(b).crew || this.labour.manned.has(b);
	}

	/** Finished at least once. Buildings that give room or housing keep doing so during an upgrade. */
	stands(b: Building) {
		return !b.ruined && (b.work <= 0 || b.next !== undefined || !!b.moved);
	}

	/** How much of something there can be: here, if it's heavy, or else in all worlds together. */
	capacity(resource: ResourceId): number {
		const { capped, hauled } = RESOURCES[resource];
		if (!capped) return Infinity;
		return hauled ? this.roomFor(resource) : this.base.capacity(resource);
	}

	/** Room for something in the storage buildings of this world. */
	roomFor(resource: ResourceId): number {
		return this.state.buildings.reduce((sum, b) => sum + (this.stands(b) ? (this.level(b).stores?.[resource] ?? 0) : 0), 0);
	}

	/**
	 * Divides up the workers. Jobs come first: they take whoever has nothing to do, and after that people
	 * leave their buildings for them, starting at the end of the line. When the job is done they go back. If
	 * a big crew is short of somebody meanwhile, the rest of it helps out where there's nobody.
	 */
	#assign() {
		let total = 0;
		let posts = 0;
		const jobs: Job[] = [];
		// Storage that's wrecked or not finished keeps what's in it to itself.
		for (const id of HAULED) this.stores[id] = 0;
		for (const b of this.state.buildings) {
			const level = this.level(b);
			if (b.goods && this.#isDepot(b)) for (const id of HAULED) this.stores[id] += b.goods[id] ?? 0;
			if (this.stands(b)) total += level.houses ?? 0;
			if (this.works(b)) posts += level.crew ?? 0;
			if (b.work > 0) jobs.push({ thing: b, needs: levelDef(b.type, b.next ?? b.level)!.builders + (b.rush ? RUSH_WORKERS : 0), hands: 0 });
		}
		for (const p of this.state.props) if (p.turn !== undefined) jobs.push({ thing: p, needs: 1, hands: 0 });
		jobs.sort((x, y) => (x.thing.turn ?? 0) - (y.thing.turn ?? 0));

		let left = total;
		for (const job of jobs) {
			job.hands = Math.min(job.needs, left);
			left -= job.hands;
		}
		const line = this.#line(this.state.buildings.filter((b) => this.level(b).crew));
		const own = this.#crews(line, total);
		const now = left === total ? own : this.#crews([...line.filter((b) => own.at.has(b)), ...line.filter((b) => !own.at.has(b))], left);
		this.labour = { total, posts, manned: own.at, staffed: now.at, crew: now.crew, jobs, building: total - left, spare: total - own.crew };
	}

	/** Buildings in the order they get a crew: as they were built, or as the player changed it. */
	#line(buildings: Building[]) {
		const place = (b: Building) => b.post ?? b.id;
		return buildings.sort((x, y) => place(x) - place(y));
	}

	/** Which buildings can be run with this many workers. */
	#crews(line: Building[], workers: number) {
		const at = new Set<Building>();
		let crew = 0;
		for (const b of line) {
			const needs = this.level(b).crew!;
			if (!this.works(b) || crew + needs > workers) continue;
			at.add(b);
			crew += needs;
		}
		return { at, crew };
	}

	/** Has nobody there, whether they're off on a job or there never was anyone, but could get somebody from another building. */
	canCall(b: Building) {
		return this.find(b.id) === b && this.works(b) && !this.staffed(b) && this.level(b).crew! <= this.labour.total - this.labour.building;
	}

	/** Has a crew there that could go and work somewhere else. */
	canSpare = (b: Building) => !!this.level(b).crew && this.labour.staffed.has(b);

	/** How many of the workers it needs would be there, with whoever has nothing to do and the crews of some other buildings. */
	called(to: Building, from: Building[]) {
		const { total, building, crew, spare, manned } = this.labour;
		const count = (of: Building[]) => of.reduce((sum, b) => sum + this.level(b).crew!, 0);
		const now = total - building - crew + count(from);
		// If it's to keep them, they can't be people who are needed elsewhere once the jobs are done.
		return manned.has(to) || this.#helping(from) ? now : Math.min(now, spare + count(from.filter((b) => manned.has(b))));
	}

	/** All of these are only run by people from elsewhere, until a job is done. */
	#helping = (from: Building[]) => from.length > 0 && !from.some((b) => this.labour.manned.has(b));

	job(thing: Building | Prop) {
		return this.labour.jobs.find((j) => j.thing === thing);
	}

	/** What a producer makes per second, with everything around it counted in. */
	output(b: Building): number {
		const { produces } = this.level(b);
		return produces && this.staffed(b) ? (1 + this.boostOf(b)) / produces.every : 0;
	}

	/** Sum of the boosts reaching a producer, 0–MAX_BOOST. */
	boostOf(b: Building): number {
		const resource = this.level(b).produces?.resource;
		let sum = 0;
		for (const other of this.state.buildings) {
			const boost = this.level(other).boost;
			if (!boost || boost.resource !== resource || !this.works(other)) continue;
			const c = centerOf(other);
			if (distanceTo(b, c.x, c.y) <= boost.radius) sum += boost.amount;
		}
		return Math.min(MAX_BOOST, sum);
	}

	gun(b: Building): Gun {
		let gun = this.guns.get(b.id);
		if (!gun) this.guns.set(b.id, (gun = { cooldown: 0, angle: IDLE_ANGLE, sinceShot: 9 }));
		return gun;
	}

	/* ---- What the player can do ---- */

	/**
	 * Brings the crews of some buildings to one that has nobody there. Everyone else stays where they are.
	 * If its own crew is only off on a job, they'll go to the buildings that gave theirs up when they're
	 * done. If it had none, this one is its own now, and those buildings are next when there's somebody new.
	 */
	call(to: Building, from: Building[]): Refusal {
		if (!this.canCall(to) || !from.length || !from.every(this.canSpare)) return "Can't be done";
		if (this.called(to, from) < this.level(to).crew!) return 'Needs more workers';
		const { manned, staffed } = this.labour;
		const line = this.#line(this.state.buildings.filter((b) => b !== to));
		// It takes over the place of the first one that gives up its crew.
		line[line.findIndex((b) => from.includes(b))] = to;
		// The new line: at work now, off on a job, helped out by others, giving up their crew, and those without.
		const groups: Building[][] = [[], [], [], [], []];
		let group = 0;
		for (const b of line) {
			if (from.includes(b)) continue;
			if (b === to) group = !manned.has(to) && this.#helping(from) ? 2 : 0;
			// What's being worked on, or needs nobody yet, stays behind whoever it was behind.
			else if (this.works(b) && this.level(b).crew) group = manned.has(b) ? (staffed.has(b) ? 0 : 1) : staffed.has(b) ? 2 : 4;
			groups[group].push(b);
		}
		for (const b of from) groups[manned.has(to) && manned.has(b) ? 1 : 3].push(b);
		groups.flat().forEach((b, i) => (b.post = i));
		this.#assign();
		return null;
	}

	#afford = (cost: Bag): Refusal => (canAfford(this.stores, cost) ? null : 'Too expensive');

	/** Whether another one may be built, wherever it goes. Only the price counts, not whether there's anyone to run it. */
	canBuild(type: BuildingId, level: number): Refusal {
		const { on, opens } = buildingDef(type);
		if (!levelDef(type, level) || !belongs(type, this.state.type)) return 'No such thing';
		if (level > this.base.level) return `Needs level ${level}`;
		if (opens && this.base.wayTo(opens)) return 'There is one already';
		if (on && !this.freeSeams(type).length) return `Needs a ${SEAMS[on].name.toLowerCase()}`;
		return this.#afford(this.cost(type, level));
	}

	/** Where a mine like this could go right now. */
	freeSeams = (type: BuildingId) => this.grid.seams.filter((s) => s.seam === buildingDef(type).on && this.grid.fits(type, SEAMS[s.seam].size, s.x, s.y));

	/**
	 * What a new one costs. You can have as many as you like, but every one of its kind you already have
	 * makes the next dearer, so that at some point a better one is worth more than another one.
	 */
	cost(type: BuildingId, level: number, have = this.state.buildings.filter((b) => b.type === type).length): Bag {
		const times = (buildingDef(type).dearer ?? 1) ** have;
		return Object.fromEntries(entries(levelDef(type, level)?.cost ?? {}).map(([id, n]) => [id, Math.round(n * times)]));
	}

	/** Whether it fits here; it can't be dropped on top of an enemy. */
	canPlace(type: BuildingId, level: number, x: number, y: number, moving?: Building): boolean {
		return this.#isFree(type, moving ? sizeOf(moving) : sizeAt(type, level), x, y, moving);
	}

	#isFree(type: BuildingId, size: number, x: number, y: number, ignore?: Building): boolean {
		if (!this.grid.fits(type, size, x, y, ignore)) return false;
		return !this.units.some((u) => u.x > x - 0.3 && u.y > y - 0.3 && u.x < x + size + 0.3 && u.y < y + size + 0.3);
	}

	build(type: BuildingId, level: number, x: number, y: number): Refusal {
		const refusal = this.canBuild(type, level);
		if (refusal) return refusal;
		if (!this.canPlace(type, level, x, y)) return 'No room there';
		const def = levelDef(type, level)!;
		this.#pay(this.cost(type, level));
		const building: Building = { id: this.base.id(), type, x, y, level, hp: def.hp * BARE, stock: 0, work: 0 };
		this.state.buildings.push(building);
		this.#order(building, def.seconds);
		this.#changed();
		this.emit({ type: 'placed', building });
		return null;
	}

	/** Seconds it takes to move a building; nothing while it's only marked out. */
	moveTime = (b: Building) => (isPlanned(b) ? 0 : Math.ceil(this.level(b).seconds * MOVE_TIME));

	canMove(b: Building): Refusal {
		if (buildingDef(b.type).rooted) return 'It has to be here';
		if (b.ruined) return 'Rebuild it first';
		return b.work > 0 && !isPlanned(b) ? 'Finish the work on it first' : null;
	}

	/** It's in its new place at once, but workers have to put it back together there. */
	move(b: Building, x: number, y: number): Refusal {
		const refusal = this.canMove(b);
		if (refusal) return refusal;
		if (!this.canPlace(b.type, b.level, x, y, b)) return 'No room there';
		if (b.x === x && b.y === y) return null;
		b.x = x;
		b.y = y;
		const time = this.moveTime(b);
		if (time) {
			this.#order(b, time);
			b.moved = true;
		}
		this.#changed();
		this.emit({ type: 'placed', building: b });
		return null;
	}

	canUpgrade(b: Building): Refusal {
		if (!levelDef(b.type, b.level + 1)) return 'No such thing';
		if (b.work > 0) return 'Already being worked on';
		if (!buildingDef(b.type).fixed && b.level >= this.base.level) return `Needs level ${b.level + 1}`;
		return this.spaceFor(b) ? this.#afford(this.upgradeCost(b)) : 'No room around it';
	}

	/**
	 * Where a building will stand once it's a level better. That may take more tiles than it has now, on
	 * whichever side they're free: undefined if there's none.
	 */
	spaceFor(b: Building): (Vec & { size: number }) | undefined {
		const now = sizeOf(b);
		const size = Math.max(now, sizeAt(b.type, b.level + 1));
		// It stays where it is if it can, and else it moves up by as little as possible.
		const by = Array.from({ length: size - now + 1 }, (_, i) => i);
		const places = by.flatMap((dy) => by.map((dx) => ({ x: b.x - dx, y: b.y - dy, size }))).sort((p, q) => q.x + q.y - p.x - p.y);
		return size === now ? places[0] : places.find((p) => this.#isFree(b.type, size, p.x, p.y, b));
	}

	/** The price of the next level, less what the old one still fetches. */
	upgradeCost(b: Building): Bag {
		const next = levelDef(b.type, b.level + 1);
		if (!next) return {};
		const old = buildingDef(b.type).fixed ? {} : this.level(b).cost;
		return Object.fromEntries(entries(next.cost).map(([id, n]) => [id, Math.max(1, n - Math.floor((old[id] ?? 0) * REFUND))]));
	}

	upgrade(b: Building): Refusal {
		const refusal = b.ruined ? 'Rebuild it first' : this.canUpgrade(b);
		if (refusal) return refusal;
		const next = levelDef(b.type, b.level + 1)!;
		const { x, y, size } = this.spaceFor(b)!;
		this.#pay(this.upgradeCost(b));
		b.next = b.level + 1;
		// The extra room is taken from now on, or somebody might build there before it's done.
		if (size > sizeOf(b)) Object.assign(b, { was: { x: b.x, y: b.y, size: sizeOf(b) }, x, y, size });
		this.#order(b, next.seconds);
		this.#changed();
		return null;
	}

	/** Puts a building at the end of the queue for workers. */
	#order(b: Building, seconds: number) {
		b.work = b.span = seconds;
		b.turn = this.base.id();
		delete b.begun;
		delete b.rush;
	}

	/** What the work that's being done on a building costs, or would cost if moving weren't free. */
	#worth(b: Building): Bag {
		if (b.next) return this.upgradeCost(b);
		if (b.moved) return scaleBag(this.level(b).cost, MOVE_TIME);
		// A repair is the only thing that takes less time than building it did.
		if ((b.span ?? b.work) < this.level(b).seconds) return this.rebuildCost(b);
		return this.cost(b.type, b.level, this.#before(b));
	}

	/** How many of its kind there were before this one. */
	#before = (b: Building) => this.state.buildings.filter((o) => o.type === b.type).indexOf(b);

	/** What it costs to speed up the work on a building: less and less, as there's less of it left. */
	rushCost(b: Building): Bag {
		const { coins, food } = this.#worth(b);
		const share = RUSH_PRICE * Math.min(1, b.work / (b.span || 1));
		const part = (n: number) => Math.max(1, Math.ceil(n * share - 1e-6));
		// Some things cost neither. Nobody hurries for nothing, though.
		return { ...((coins || !food) && { coins: part(coins ?? 0) }), ...(food && { food: part(food) }) };
	}

	/** Whether there's anyone left to help out on a job, after those who are on it and on the ones before it. */
	canHelp(b: Building) {
		const { total, jobs } = this.labour;
		const at = jobs.findIndex((j) => j.thing === b);
		return at >= 0 && total - jobs.slice(0, at + 1).reduce((sum, j) => sum + j.hands, 0) >= RUSH_WORKERS;
	}

	canRush(b: Building): Refusal {
		if (b.work <= 0) return 'Nobody is working on it';
		if (b.rush) return "It can't go any faster";
		return this.canHelp(b) ? this.#afford(this.rushCost(b)) : 'Needs another worker';
	}

	/** Pays for the work on a building to go faster. With fewer workers than that takes, it doesn't go as fast. */
	rush(b: Building): Refusal {
		const refusal = this.canRush(b);
		if (refusal) return refusal;
		this.#pay(this.rushCost(b));
		b.rush = true;
		this.#assign();
		this.emit({ type: 'rushed', building: b });
		return null;
	}

	/** Moves a job to the front of the queue. */
	hurry(thing: Building | Prop) {
		if (thing.turn === undefined) return;
		thing.turn = Math.min(...this.labour.jobs.map((j) => j.thing.turn ?? 0)) - 1;
		this.#changed();
	}

	/** Calls off an upgrade: everything back if nobody started yet, otherwise part of it. */
	cancelUpgrade(b: Building) {
		if (!b.next) return;
		this.gain(this.#leftover(b));
		this.#stopWork(b);
		this.#changed();
	}

	/** What can be saved of an upgrade that's called off. */
	#leftover(b: Building): Bag {
		return b.next ? scaleBag(this.upgradeCost(b), b.begun ? REFUND : 1) : {};
	}

	#stopWork(b: Building) {
		// An upgrade that isn't going to happen gives back the room it was to take.
		if (b.was) Object.assign(b, b.was);
		this.#settleSize(b);
		b.work = 0;
		delete b.span;
		delete b.begun;
		delete b.turn;
		delete b.next;
		delete b.moved;
		delete b.rush;
	}

	/** Its size only needs keeping while it's not the one that goes with its level. */
	#settleSize(b: Building) {
		delete b.was;
		if (b.size === sizeAt(b.type, b.level)) delete b.size;
	}

	/** After anything on the map changed. */
	#changed() {
		this.#remap();
		this.#assign();
	}

	/** Upgrades every building of this type and level that can still be paid for. */
	upgradeAll(b: Building) {
		const { type, level } = b;
		let count = 0;
		for (const other of this.state.buildings) {
			if (other.type === type && other.level === level && !this.upgrade(other)) count++;
		}
		return count;
	}

	/** What removing it gives back: all of it while it's only marked out. */
	refund(b: Building): Bag {
		// Counting only the ones before it, so this is never more than was paid.
		if (isPlanned(b)) return this.cost(b.type, b.level, this.#before(b));
		return addBag(scaleBag(this.level(b).cost, b.ruined ? REFUND / 2 : REFUND), this.#leftover(b));
	}

	canRemove(b: Building): Refusal {
		const { fixed, opens } = buildingDef(b.type);
		if (fixed) return 'You live here';
		return opens && this.base.at(opens) ? 'There are people down there' : null;
	}

	remove(b: Building): Refusal {
		const refusal = this.canRemove(b);
		if (refusal) return refusal;
		// What's in it is yours too.
		if (!b.ruined) this.collect(b);
		this.gain(this.refund(b));
		this.state.buildings = this.state.buildings.filter((other) => other !== b);
		// Coal and such goes to the other storage buildings, as far as it fits.
		const left = { ...b.goods };
		const made = this.level(b).produces?.resource;
		if (made && RESOURCES[made].hauled) addBag(left, { [made]: b.stock });
		for (const trip of b.trips ?? []) if (trip) addBag(left, trip.load);
		this.gain(Object.fromEntries(entries(left).map(([id, n]) => [id, Math.floor(n)])));
		this.guns.delete(b.id);
		this.#changed();
		this.emit({ type: 'removed', building: b });
		return null;
	}

	rebuildCost = (b: Building): Bag => scaleBag(this.level(b).cost, REBUILD);

	/** Seconds it takes to put a wreck back up. */
	rebuildTime = (b: Building) => Math.ceil(this.level(b).seconds * REBUILD_TIME);

	/** It stays a wreck until workers get to it. */
	rebuild(b: Building): Refusal {
		if (!b.ruined) return null;
		if (b.work > 0) return 'Already waiting for workers';
		const cost = this.rebuildCost(b);
		if (!canAfford(this.stores, cost)) return 'Too expensive';
		this.#pay(cost);
		this.#order(b, Math.max(1, this.rebuildTime(b)));
		this.#changed();
		return null;
	}

	/** Rebuilds as many wrecks as there's money for, cheapest first. */
	rebuildAll() {
		const total = (b: Building) => entries(this.rebuildCost(b)).reduce((sum, [, n]) => sum + n, 0);
		const ruins = this.state.buildings.filter((b) => b.ruined && !b.work).sort((a, b) => total(a) - total(b));
		return ruins.filter((b) => !this.rebuild(b)).length;
	}

	/** What's waiting in a building: what it makes, or the coins a stall took in. */
	stockOf(b: Building): ResourceId | undefined {
		const { produces, trade } = this.level(b);
		return produces?.resource ?? (trade ? 'coins' : undefined);
	}

	/** What it makes has to be collected by hand. Carriers see to the heavy things. */
	gathers = (b: Building) => {
		const resource = this.stockOf(b);
		return !!resource && !RESOURCES[resource].hauled;
	};

	collect(b: Building): number {
		const resource = this.stockOf(b);
		if (!resource || !this.gathers(b) || b.stock < 1) return 0;
		const amount = Math.floor(Math.min(b.stock, this.capacity(resource) - this.stores[resource]));
		const { x, y } = centerOf(b);
		if (amount < 1) {
			this.emit({ type: 'full', x, y, resource });
			return 0;
		}
		b.stock -= amount;
		this.stores[resource] += amount;
		this.emit({ type: 'collected', x, y, resource, amount });
		return amount;
	}

	/**
	 * While nobody is there to collect, workers bring in what doesn't fit in a building any more. That way work goes
	 * on for as long as there's room in the stores, and there's something waiting everywhere when you come back.
	 */
	#overflow(b: Building, holds: number) {
		const resource = this.stockOf(b)!;
		const extra = Math.ceil(b.stock - holds - 1e-6);
		if (extra <= 0) return;
		const amount = Math.max(0, Math.min(extra, Math.floor(this.capacity(resource) - this.stores[resource])));
		this.stores[resource] += amount;
		b.stock = Math.min(holds, b.stock - amount);
	}

	/** How much more fits in a building, with somebody to bring in the rest or not. */
	#roomFor = (b: Building, holds: number) => (this.#left && !RESOURCES[this.stockOf(b)!].hauled ? Infinity : holds - b.stock);

	collectAll() {
		for (const b of this.state.buildings) if (this.works(b)) this.collect(b);
	}

	/** Sends a worker to clear something, as soon as one is free. */
	clear(prop: Prop) {
		prop.work ??= propDef(prop.type).seconds;
		prop.turn = this.base.id();
		this.#changed();
	}

	/** Leaves it for now. What's been chopped stays chopped. */
	stopClearing(prop: Prop) {
		delete prop.turn;
		this.#changed();
	}

	#cleared(prop: Prop) {
		this.state.props = this.state.props.filter((p) => p !== prop);
		const bag = addBag({ ...propDef(prop.type).yields }, prop.loot ?? {});
		this.gain(bag);
		this.#remap();
		this.emit({ type: 'cleared', prop });
		this.emit({ type: 'gained', x: prop.x + 0.5, y: prop.y + 0.5, bag });
	}

	/* ---- Trade ---- */

	/** Puts something out for sale, or clears the table with null. */
	putOut(b: Building, resource: ResourceId | null) {
		// What to keep back was meant for the old one.
		if (resource !== b.sells) delete b.keep;
		if (resource) b.sells = resource;
		else delete b.sells;
	}

	/** Sells no further than this many left in your stores. */
	keepBack(b: Building, amount: number) {
		b.keep = Math.max(0, amount);
	}

	/** People walking by, one after the other. */
	#trade(b: Building, trade: Trade, dt: number) {
		if (!this.staffed(b)) return;
		b.wait = (b.wait ?? trade.every) - dt;
		while (b.wait <= 0) {
			b.wait += trade.every;
			this.#customer(b, trade);
		}
	}

	#customer(b: Building, trade: Trade) {
		const { sells } = b;
		const lot = sells && RESOURCES[sells].lot;
		if (!lot) return;
		const spare = Math.min(this.stores[sells], this.#left?.[sells] ?? Infinity) - (b.keep ?? 0);
		const lots = Math.min(trade.lots, Math.floor(spare / lot.amount), Math.floor(this.#roomFor(b, trade.holds) / lot.coins));
		if (lots < 1) return;
		this.#pay({ [sells]: lots * lot.amount });
		b.stock += lots * lot.coins;
		if (this.#left) {
			this.#left[sells] -= lots * lot.amount;
			this.#overflow(b, trade.holds);
		}
		this.emit({ type: 'sold', building: b, resource: sells, amount: lots * lot.amount, coins: lots * lot.coins });
	}

	/** Whether there's a stall where things can be bought. */
	get canBuy() {
		return this.state.buildings.some((b) => this.works(b) && this.staffed(b) && this.level(b).trade?.buys);
	}

	buy(resource: ResourceId, amount: number): Refusal {
		const { buy } = RESOURCES[resource];
		if (!buy) return 'Nobody sells that';
		if (!this.canBuy) return 'Needs a market table with somebody behind it';
		if (this.stores[resource] + amount > this.capacity(resource)) return 'No room for it';
		if (this.stores.coins < buy * amount) return 'Too expensive';
		this.stores.coins -= buy * amount;
		this.stores[resource] += amount;
		return null;
	}

	/* ---- Carrying ---- */

	/** A storage building, in use: where heavy things are kept. */
	#isDepot = (b: Building) => HAULED.some((id) => this.level(b).stores?.[id]) && this.stands(b);

	/** How much more of something heavy fits in this one storage building. */
	roomIn = (b: Building, resource: ResourceId) => (this.#isDepot(b) ? Math.max(0, (this.level(b).stores?.[resource] ?? 0) - (b.goods?.[resource] ?? 0)) : 0);

	/** Moves something heavy into a storage building, or out of it. */
	#shift(depot: Building, resource: ResourceId, amount: number) {
		depot.goods = { ...depot.goods, [resource]: (depot.goods?.[resource] ?? 0) + amount };
		this.stores[resource] += amount;
	}

	/** How somebody with a barrow walks from one building to another, and how long that takes. Not the shortest way, but the quickest. */
	route(from: Building, to: Building): Route {
		if (this.#routesFor !== this.grid.version) {
			this.#routes.clear();
			this.#routesFor = this.grid.version;
		}
		const key = `${from.id}:${to.id}`;
		let route = this.#routes.get(key);
		if (route) return route;
		const size = sizeOf(to);
		const outside = ({ x, y }: Vec) => distanceTo(from, x, y) > 0 && distanceTo(to, x, y) > 0;
		const way = findPath(this.grid, centerOf(from), { x: to.x, y: to.y, size }, true, from).filter(outside);
		let t = LOADING;
		const points: Route['points'] = [];
		for (const p of way) {
			const before = points.at(-1);
			t += (before ? Math.hypot(p.x - before.x, p.y - before.y) : 0) / (CARRY_SPEED * (this.grid.paved(p.x, p.y) ? PATH_SPEED : 1));
			points.push({ ...p, t });
		}
		// Next door: there's only the loading to do.
		if (!points.length) points.push({ x: (centerOf(from).x + centerOf(to).x) / 2, y: (centerOf(from).y + centerOf(to).y) / 2, t });
		route = { points, seconds: t };
		this.#routes.set(key, route);
		return route;
	}

	/** The other storage building that's quickest to walk to, of those that will do. Only looks into the few that are closest. */
	#nearestDepot(b: Building, suits: (depot: Building) => boolean): Building | undefined {
		const c = centerOf(b);
		const far = (d: Building) => Math.hypot(centerOf(d).x - c.x, centerOf(d).y - c.y);
		return this.state.buildings
			.filter((d) => d !== b && this.#isDepot(d) && suits(d))
			.sort((x, y) => far(x) - far(y))
			.slice(0, 3)
			.sort((x, y) => this.route(b, x).seconds - this.route(b, y).seconds)[0];
	}

	/** Where its carriers would go now: to bring what it makes, or to fetch the first thing it uses. */
	depotOf(b: Building): Building | undefined {
		const { produces, lift } = this.level(b);
		if (!produces) return this.#nearestDepot(b, (d) => !lift || HAULED.some((id) => this.roomIn(d, id) >= 1));
		const used = entries(produces.uses ?? {})[0]?.[0];
		return (used && this.#nearestDepot(b, (d) => (d.goods?.[used] ?? 0) >= 1)) ?? this.#nearestDepot(b, (d) => this.roomIn(d, produces.resource) >= 1);
	}

	/** Something it can't go on without and that's in no storage building. */
	lacks(b: Building): ResourceId | undefined {
		return entries(this.level(b).produces?.uses ?? {}).find(([id, n]) => (b.goods?.[id] ?? 0) < n && this.stores[id] < 1 && !b.trips?.some((t) => t?.load[id]))?.[0];
	}

	/** Has run out of something it uses, for now or for longer. */
	isEmpty(b: Building) {
		return entries(this.level(b).produces?.uses ?? {}).some(([id]) => (b.goods?.[id] ?? 0) < 1e-3);
	}

	/** It's full, and there's no storage building that has room for what it makes. */
	isStuck(b: Building) {
		const { produces, haul, lift } = this.level(b);
		if (lift) {
			// Full of one thing is fine, as long as there's something else to do.
			const there = HAULED.filter((id) => (b.goods?.[id] ?? 0) >= 1);
			return there.some((id) => b.goods![id]! >= lift.holds) && !this.state.buildings.some((d) => there.some((id) => this.roomIn(d, id) >= 1));
		}
		return !!produces && !!haul && b.stock >= produces.holds && !this.state.buildings.some((d) => this.roomIn(d, produces.resource) >= 1);
	}

	/** Where a carrier is on the way, and which way they're going. */
	whereabouts(b: Building, trip: Trip): Vec & { dx: number; dy: number } {
		const to = this.find(trip.to);
		const points = to ? this.route(b, to).points : [{ ...centerOf(b), t: 0 }];
		const last = points[points.length - 1];
		const gone = trip.seconds ? (1 - trip.left / trip.seconds) * last.t : 0;
		const t = trip.back ? last.t - gone : gone;
		const i = Math.max(1, points.findIndex((p) => p.t >= t));
		const [a, c] = [points[i - 1], points[i] ?? last];
		const share = c.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (c.t - a.t))) : 0;
		const way = trip.back ? -1 : 1;
		return { x: a.x + (c.x - a.x) * share, y: a.y + (c.y - a.y) * share, dx: (c.x - a.x) * way, dy: (c.y - a.y) * way };
	}

	/** Its carriers go back and forth. Whoever is on the way always finishes the trip. */
	#haul(b: Building, haul: Haul, dt: number) {
		const trips = (b.trips ??= Array(haul.carriers).fill(null));
		for (let i = 0; i < haul.carriers; i++) {
			let left = dt;
			for (;;) {
				const trip = (trips[i] ??= this.#setOff(b, haul));
				if (!trip) break;
				if (trip.left > left) {
					trip.left -= left;
					break;
				}
				left -= trip.left;
				if (trip.back) {
					this.#unload(b, trip);
					trips[i] = null;
				} else {
					this.#swap(b, trip, haul);
					trip.back = true;
					trip.left = trip.seconds;
				}
			}
		}
	}

	/** Sends a carrier out, if there's enough to bring or something to fetch, and a storage building for it. */
	#setOff(b: Building, { load }: Haul): Trip | null {
		if (!this.works(b) || !this.staffed(b)) return null;
		const { produces, lift } = this.level(b);
		if (!produces) return lift ? this.#clearOut(b, load) : this.#gather(b, load);
		const made = produces.resource;
		const ready = Math.floor(b.stock);
		const full = ready >= Math.min(load, produces.holds);
		const bring = full ? this.#nearestDepot(b, (d) => this.roomIn(d, made) >= 1) : undefined;
		const fetch = this.#toFetch(b, load);
		let to = fetch && this.#nearestDepot(b, (d) => (d.goods?.[fetch] ?? 0) >= 1);
		// Fetching goes first, unless that leaves what's made here standing around.
		const only = bring && (!to || this.roomIn(to, made) < 1);
		if (only) to = bring;
		if (!to) return null;
		const taken = Math.max(0, Math.min(load, ready, this.roomIn(to, made)));
		b.stock -= taken;
		const { seconds } = this.route(b, to);
		return { to: to.id, seconds, left: seconds, load: taken ? { [made]: taken } : {}, ...(fetch && !only ? { fetch } : {}) };
	}

	/** The top of a lift: takes away what came up, the biggest pile first, and whatever else fits on the barrow. */
	#clearOut(b: Building, load: number): Trip | null {
		const ready = (id: ResourceId) => Math.floor(b.goods?.[id] ?? 0);
		const piles = HAULED.filter((id) => ready(id) >= 1).sort((x, y) => ready(y) - ready(x));
		for (const first of piles) {
			const to = this.#nearestDepot(b, (d) => this.roomIn(d, first) >= 1);
			if (!to) continue;
			const taken: Bag = {};
			let space = load;
			for (const id of [first, ...piles.filter((p) => p !== first)]) {
				const n = Math.min(space, ready(id), Math.floor(this.roomIn(to, id)));
				if (n < 1) continue;
				taken[id] = n;
				b.goods = { ...b.goods, [id]: b.goods![id]! - n };
				space -= n;
			}
			const { seconds } = this.route(b, to);
			return { to: to.id, seconds, left: seconds, load: taken };
		}
		return null;
	}

	/** The bottom of a lift: fetches what's in other storage buildings, when it's running low on something that has to go up. */
	#gather(b: Building, load: number): Trip | null {
		const coming = (id: ResourceId) => (b.trips ?? []).reduce((sum, t) => sum + (t?.fetch === id ? (t.back ? (t.load[id] ?? 0) : load) : 0), 0);
		const fetch = HAULED.map((id) => ({ id, have: (b.goods?.[id] ?? 0) + coming(id) }))
			// The other half is for what's brought here straight from the mines.
			.filter(({ id, have }) => !b.stays?.includes(id) && have + load <= (this.level(b).stores?.[id] ?? 0) / 2 && this.stores[id] - (b.goods?.[id] ?? 0) >= 1)
			.sort((x, y) => x.have - y.have)[0]?.id;
		const to = fetch && this.#nearestDepot(b, (d) => (d.goods?.[fetch] ?? 0) >= 1);
		if (!to) return null;
		const { seconds } = this.route(b, to);
		return { to: to.id, seconds, left: seconds, load: {}, fetch };
	}

	/** Loads the lift at the bottom: an equal share of everything that may go up and that there's room for at the top. */
	takeUp(load: number, room: (id: ResourceId) => number): Bag | null {
		const b = this.heart;
		if (!this.#isDepot(b)) return null;
		const ready = HAULED.filter((id) => !b.stays?.includes(id))
			.map((id) => ({ id, n: Math.floor(Math.min(b.goods?.[id] ?? 0, room(id))) }))
			.filter(({ n }) => n >= 1)
			.sort((x, y) => x.n - y.n);
		const taken: Bag = {};
		ready.forEach(({ id, n }, i) => {
			// What a small pile leaves over is shared by the others.
			taken[id] = Math.min(n, Math.ceil(load / (ready.length - i)));
			load -= taken[id];
			this.#shift(b, id, -taken[id]);
		});
		return ready.length ? taken : null;
	}

	/** Whether something may go up, or stays down here. */
	letUp(resource: ResourceId, up: boolean) {
		const b = this.heart;
		const stays = (b.stays ?? []).filter((id) => id !== resource);
		b.stays = up ? stays : [...stays, resource];
	}

	/** What it's shortest of, counting what's on the way: only if there's room for a load, and some to be had. */
	#toFetch(b: Building, load: number): ResourceId | undefined {
		const uses = entries(this.level(b).produces?.uses ?? {});
		const coming = (id: ResourceId) => (b.trips ?? []).reduce((sum, t) => sum + (t?.fetch === id ? (t.back ? (t.load[id] ?? 0) : load) : 0), 0);
		return uses
			.map(([id, n]) => ({ id, n, have: (b.goods?.[id] ?? 0) + coming(id) }))
			.filter(({ id, n, have }) => n * BATCHES - have >= load && this.stores[id] >= 1)
			.sort((x, y) => x.have / x.n - y.have / y.n)[0]?.id;
	}

	/** At the storage building: puts down what fits and picks up what's needed. */
	#swap(b: Building, trip: Trip, { load }: Haul) {
		const depot = this.find(trip.to);
		if (!depot || !this.#isDepot(depot)) return;
		for (const [id, n] of entries(trip.load)) {
			const fits = Math.min(n, this.roomIn(depot, id));
			this.#shift(depot, id, fits);
			trip.load[id] = n - fits;
		}
		if (!trip.fetch) return;
		const taken = Math.min(load, Math.floor(depot.goods?.[trip.fetch] ?? 0));
		if (taken < 1) return;
		this.#shift(depot, trip.fetch, -taken);
		addBag(trip.load, { [trip.fetch]: taken });
	}

	/** Back at work: what it uses goes on the pile, what couldn't be put anywhere goes back to where it came from. */
	#unload(b: Building, trip: Trip) {
		for (const [id, n] of entries(trip.load)) {
			if (id === this.level(b).produces?.resource) b.stock += n;
			else b.goods = { ...b.goods, [id]: (b.goods?.[id] ?? 0) + n };
		}
	}

	/* ---- Land ---- */

	/** Whether a plot can be opened up now. */
	canOpen(plot: Plot): Refusal {
		if (owns(this.state, plot)) return 'Already yours';
		if (!canReach(this.state, plot)) return 'Open up the land in between first';
		if (this.stores.coins < priceOf(this.state, plot)) return 'Too expensive';
		return null;
	}

	openLand(plot: Plot): Refusal {
		const refusal = this.canOpen(plot);
		if (refusal) return refusal;
		this.stores.coins -= priceOf(this.state, plot);
		this.addLand(plot);
		return null;
	}

	/** Adds a plot, with everything and everyone on it. It can be anywhere next to what's there already. */
	addLand(plot: Plot) {
		const { state } = this;
		if (owns(state, plot)) return;
		const { props, nests } = surveyOf(state, this.base.save.seed, plot);
		state.land.push({ x: plot.x, y: plot.y });
		for (const p of props) state.props.push({ id: this.base.id(), ...p });
		for (const [i, n] of nests.entries()) this.#nestle(n, FIRST_PARTY + i * 25);
		this.#changed();
		this.emit({ type: 'opened', plot });
	}

	#nestle(at: Pick<Nest, 'type' | 'x' | 'y' | 'rank' | 'settled'>, timer: number) {
		const nest: Nest = { id: this.base.id(), ...at, hp: 0, age: 0, timer, sent: 0, stash: {} };
		nest.hp = nestHp(nest);
		this.state.nests.push(nest);
		return nest;
	}

	/** A tree or boulder that wasn't there before. */
	grow(at: Omit<Prop, 'id'>) {
		const prop: Prop = { id: this.base.id(), ...at };
		this.state.props.push(prop);
		this.#changed();
		this.emit({ type: 'sprouted', prop });
	}

	/** Somebody makes themselves at home on land that's yours. Their first party comes after `timer` seconds. */
	settle(at: Pick<Nest, 'type' | 'x' | 'y' | 'rank'>, timer: number) {
		const nest = this.#nestle({ ...at, settled: true }, timer);
		this.#changed();
		this.emit({ type: 'settled', nest });
	}

	/* ---- Nests ---- */

	#stepNests(dt: number) {
		const { state } = this;
		const peace = state.truce > 0;
		state.truce = Math.max(0, state.truce - dt);
		for (const n of state.nests) {
			const before = nestHp(n);
			n.age += dt;
			// Stronger with age.
			n.hp += nestHp(n) - before;
			const angry = !this.#calm(n);
			if (!angry) n.hp = Math.min(nestHp(n), n.hp + (nestHp(n) / 300) * dt);
			if (peace && !angry) continue;
			// Quicker when somebody is knocking the door down.
			n.timer -= dt * (angry ? 1.6 : 1);
			if (n.timer > 0) continue;
			n.timer = nestDef(n.type).every;
			if (this.units.length < MOST_ABOUT && this.units.filter((u) => u.nest === n.id).length < MOST_OUT) this.#sendParty(n);
		}
	}

	#sendParty(n: Nest) {
		const types = party(this.base.save.seed, n);
		const c = middleOfNest(n);
		const home = centerOf(this.heart);
		const towards = Math.atan2(home.y - c.y, home.x - c.x);
		// They come out on the side of your House, in a loose half circle.
		types.forEach((type, i) => {
			const a = towards + ((i + 0.5) / types.length - 0.5) * 2.4;
			const r = nestDef(n.type).size / 2 + 0.5;
			this.spawn(type, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, n);
		});
		n.sent++;
		this.emit({ type: 'party', nest: n });
	}

	hurtNest(n: Nest, amount: number) {
		if (n.hp <= 0) return;
		n.hp -= amount;
		this.#struck.set(n.id, this.time);
		if (n.hp > 0) return;
		const { state } = this;
		state.nests = state.nests.filter((other) => other !== n);
		const bag = addBag(insideOf(n), n.stash);
		this.gain(bag);
		this.#changed();
		this.emit({ type: 'smashed', nest: n });
		this.emit({ type: 'gained', ...middleOfNest(n), bag });
	}

	/** Not hit for a while. */
	#calm = ({ id }: { id: number }) => this.time - (this.#struck.get(id) ?? -Infinity) > CALM;

	#pay(bag: Bag) {
		for (const [id, n] of entries(bag)) {
			if (!RESOURCES[id].hauled) this.stores[id] -= n;
			else this.#spread(id, -n);
		}
	}

	/** Takes something heavy out of storage, or puts it in, wherever there is some or there's room. */
	#spread(resource: ResourceId, amount: number) {
		for (const b of this.state.buildings) {
			if (!amount) return;
			if (!this.#isDepot(b)) continue;
			const part = amount > 0 ? Math.min(amount, this.roomIn(b, resource)) : Math.max(amount, -(b.goods?.[resource] ?? 0));
			if (part) this.#shift(b, resource, part);
			amount -= part;
		}
	}

	/** Adds to the stores, up to what fits. */
	gain(bag: Bag) {
		for (const [id, n] of entries(bag)) {
			if (RESOURCES[id].hauled) this.#spread(id, n);
			else this.stores[id] = Math.max(this.stores[id], Math.min(this.capacity(id), this.stores[id] + n));
		}
	}

	/* ---- Time ---- */

	step(dt: number) {
		this.time += dt;
		this.searches = 2;
		this.#work(dt);
		for (const b of this.state.buildings) this.#tend(b, dt);
		this.#stepNests(dt);
		stepNature(this, dt, false);
		stepFight(this, dt);
		if (this.heart.ruined) this.#fall();
	}

	/* For `Base.away`, which has the clock. */

	leave() {
		this.#left = { ...this.stores };
		for (const id of HAULED) this.#left[id] = Infinity;
	}

	back() {
		this.#assign();
		this.#left = null;
	}

	/** Seconds until the first job is done. */
	get nextDone(): number {
		this.#assign();
		return Math.min(...this.labour.jobs.map((j) => (j.hands ? timeLeft(j) : Infinity)));
	}

	/** Somebody here carries things around. */
	get hauls(): boolean {
		return this.state.buildings.some((b) => this.level(b).haul);
	}

	/** Coins that are waiting in the stalls. */
	get takings(): number {
		return this.state.buildings.reduce((sum, b) => sum + (this.level(b).trade ? b.stock : 0), 0);
	}

	/** Time goes by without anybody watching. In this order: what gets finished only starts producing after that. */
	pass(dt: number) {
		for (const b of this.state.buildings) this.#tend(b, dt);
		this.#work(dt);
		stepNature(this, dt, true);
	}

	/** Everyone with a job gets on with it. */
	#work(dt: number) {
		this.#assign();
		for (const job of this.labour.jobs) {
			const { thing, hands } = job;
			if (!hands) continue;
			if ('level' in thing && !thing.begun) this.#begin(thing);
			const done = Math.min(thing.work ?? 0, dt * pace(job, hands));
			thing.work = (thing.work ?? 0) - done;
			// Added bit by bit, so that what enemies do to it in the meantime counts.
			if ('level' in thing && !thing.next && !thing.moved) thing.hp = Math.min(this.level(thing).hp, thing.hp + (this.level(thing).hp * (1 - BARE) * done) / (thing.span || 1));
			if (thing.work > 1e-6) continue;
			if ('level' in thing) this.#finish(thing);
			else this.#cleared(thing);
		}
	}

	/** The first worker arrives: a plan becomes a building site, a wreck a repair. */
	#begin(b: Building) {
		b.begun = true;
		if (!b.next && !b.moved) b.hp = this.level(b).hp * BARE;
		delete b.ruined;
		this.#remap();
		this.emit({ type: 'started', building: b });
	}

	#tend(b: Building, dt: number) {
		const level = this.level(b);
		if (level.haul && !b.ruined) this.#haul(b, level.haul, dt);
		if (!this.works(b)) return;
		if (level.produces && this.#roomFor(b, level.produces.holds) > 0) this.#produce(b, level.produces, dt);
		if (level.trade) this.#trade(b, level.trade, dt);
		if (b.hp < level.hp && this.#calm(b)) b.hp = Math.min(level.hp, b.hp + (level.hp / MEND) * dt);
	}

	#produce(b: Building, { holds, uses = {} }: NonNullable<Level['produces']>, dt: number) {
		let made = Math.min(this.#roomFor(b, holds), this.output(b) * dt);
		for (const [id, n] of entries(uses)) made = Math.min(made, (b.goods?.[id] ?? 0) / n);
		if (made <= 0) return;
		for (const [id, n] of entries(uses)) b.goods![id] = Math.max(0, b.goods![id]! - made * n);
		b.stock += made;
		if (this.#left && !RESOURCES[this.stockOf(b)!].hauled) this.#overflow(b, holds);
	}

	#finish(b: Building) {
		const before = this.level(b).hp;
		if (b.next) {
			b.level = b.next;
			b.hp += this.level(b).hp - before;
			this.#settleSize(b);
		}
		this.#stopWork(b);
		if (this.level(b).hp - b.hp < 1) b.hp = this.level(b).hp;
		this.#remap();
		this.emit({ type: 'finished', building: b });
		const { opens } = buildingDef(b.type);
		if (opens) this.base.discover(opens);
	}

	/** The House is gone. They help themselves and go off to celebrate, so there's always a way back. */
	#fall() {
		const { state } = this;
		const lost = scaleBag({ ...this.stores, gems: 0, hats: 0 }, LOOTED);
		this.#pay(lost);
		for (const u of this.units) addBag(lost, u.loot);
		// To the nest that most of them came from.
		const share = (n: Nest) => this.units.filter((u) => u.nest === n.id).length;
		const home = centerOf(this.heart);
		const near = (n: Nest) => distanceToNest(n, home.x, home.y);
		const nest = state.nests.reduce<Nest | null>((best, n) => (!best || share(n) > share(best) || (share(n) === share(best) && near(n) < near(best)) ? n : best), null);
		if (nest) addBag(nest.stash, lost);

		this.units = [];
		this.shots = [];
		state.truce = TRUCE;
		// The House and what it takes to earn a living are patched up for free, or it would never get going again.
		for (const b of state.buildings) {
			if (!b.ruined || !(buildingDef(b.type).fixed || buildingDef(b.type).spared)) continue;
			this.#stopWork(b);
			delete b.ruined;
			b.hp = this.level(b).hp / 2;
		}
		this.#changed();
		this.emit({ type: 'fell', fall: { lost, nest } });
	}

	spawn(type: UnitId, x: number, y: number, nest?: Nest): Unit {
		const def = unitDef(type);
		const hp = Math.round(def.hp * (nest ? toughness(nest) : 1));
		// Never off the land: there'd be no way back.
		if (!this.grid.owns(x, y) && nest) ({ x, y } = middleOfNest(nest));
		const unit: Unit = {
			id: this.base.id(), type, x, y, hp, maxHp: hp,
			path: [], pathFor: '', target: null, rethink: 0, cooldown: 0.4,
			under: def.moves === 'dig', leaving: false, loot: {}, timer: 0, face: 1, moving: true, sinceHit: 9,
			nest: nest?.id
		};
		this.units.push(unit);
		return unit;
	}

	/** A building takes a hit. */
	hurtBuilding(b: Building, amount: number) {
		if (b.ruined) return;
		b.hp -= amount;
		this.#struck.set(b.id, this.time);
		if (b.hp <= 0) this.wreck(b);
	}

	wreck(b: Building) {
		this.gain(this.#leftover(b));
		this.#stopWork(b);
		b.hp = 0;
		b.ruined = true;
		b.stock = 0;
		// Whoever was out with a barrow has nothing to come back to.
		delete b.trips;
		this.#remap();
		this.emit({ type: 'wrecked', building: b });
	}
}
