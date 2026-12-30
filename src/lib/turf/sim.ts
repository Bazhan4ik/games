import type { Base } from './base.ts';
import { biomeDef, biomeOf } from './biomes.ts';
import { buildingDef, levelDef, type Level } from './buildings.ts';
import { stepFight } from './combat.ts';
import { CALM, LOOTED, MAX_BOOST, MEND, TRUCE } from './config.ts';
import { patchUp, stepWork, wreck } from './construction.ts';
import { centerOf, distanceTo, distanceToNest, Grid, stands } from './grid.ts';
import { isApart, isCutOff, noRoomFor, share, stepHaul, stepTrain } from './haul.ts';
import { divide, timeLeft } from './labour.ts';
import { owns, plotOf } from './land.ts';
import { isDark, isLit, stepLamp } from './light.ts';
import { stepNature } from './nature.ts';
import { FIRST_PARTY, nestHp } from './nests.ts';
import { Power } from './power.ts';
import { stepNests, stepRaids } from './raids.ts';
import { seeded, type Random } from './random.ts';
import { addBag, emptyStores, entries, GOODS, isGood, RESOURCES, scaleBag, type Bag, type GoodId, type ResourceId, type Stores } from './resources.ts';
import { toughness } from './strength.ts';
import { stepTrade } from './trade.ts';
import type { Building, Gun, Labour, Nest, Plot, Prop, Shot, SimEvent, Trouble, Unit, Vec, World } from './types.ts';
import { unitDef, type UnitId } from './units.ts';
import { Ways } from './ways.ts';
import { canReach, priceOf, surveyOf, worldDef } from './worlds/index.ts';

/** Weapons at rest point down-right, where they're best seen from the side. */
export const IDLE_ANGLE = 0.12;

/** Why something can't be done; null means it can. The player sees that it can't, and works out why. */
export type Refusal = string | null;

/** Nobody needs to hear about these when they come back. */
const ROUTINE: SimEvent['type'][] = ['sold', 'stored', 'sprouted', 'dusk', 'dawn'];

/**
 * One world: its rules and state, no drawing, no DOM. `step` moves time along. What happens is reported through
 * `events`. All worlds together are a `Base`.
 *
 * This is what the rules have in common: what's where, what there is, and in which order everything gets its turn.
 * The rules themselves are in the files next to this one, each about one thing, and take a `Sim` to work on:
 * construction.ts, labour.ts, haul.ts, trade.ts, light.ts, power.ts, raids.ts, combat.ts and nature.ts.
 */
export class Sim {
	base: Base;
	state: World;
	/** What's in storage in this world, all of it together, and your coins. */
	stores: Stores;
	grid = new Grid();
	ways = new Ways(this.grid);
	power = new Power(this);
	/** For what's left to chance. */
	random: Random;
	shots: Shot[] = [];
	guns = new Map<number, Gun>();
	/** Who is doing what right now. Worked out anew on every step and after every action. */
	labour: Labour = { total: 0, posts: 0, manned: new Set(), staffed: new Set(), crew: 0, jobs: [], building: 0, spare: 0 };
	/** Seconds this session has been running. */
	time = 0;
	/** Nobody can see a thing without a light. */
	dark = false;
	/** Buildings that may give light, and those that speed up others. */
	lights: Building[] = [];
	#boosters: Building[] = [];
	#lit = new Map<Building, boolean>();
	/** How many more enemies may look for a way this step, so that a crowd doesn't do it all at once. */
	searches = 0;
	/** While you're away: what's left of what there was when you went. Nothing else is for sale until you're back. */
	left: Stores | null = null;
	/** When each building or nest was last hit. */
	#struck = new Map<number, number>();
	#events: SimEvent[] = [];

	constructor(base: Base, state: World) {
		this.base = base;
		this.state = state;
		const { save } = base;
		this.stores = Object.defineProperty(emptyStores(), 'coins', { enumerable: true, get: () => save.coins, set: (n: number) => (save.coins = n) });
		this.random = seeded(save.seed ^ save.nextId);
		this.dark = isDark(this);
		this.changed();
	}

	/** After something on the map changed. */
	remap() {
		this.grid.rebuild(this.state, this.base.save.seed);
		const having = (part: 'light' | 'boost') => this.state.buildings.filter((b) => this.level(b)[part]);
		this.lights = having('light');
		this.#lit.clear();
		this.#boosters = having('boost');
	}

	/** Works out again who's where, and what's in storage. What's in a building that's wrecked or not finished stays there. */
	assign() {
		for (const id of GOODS) this.stores[id] = 0;
		for (const b of this.state.buildings) if (b.goods && this.isDepot(b)) for (const id of GOODS) this.stores[id] += b.goods[id] ?? 0;
		this.labour = divide(this);
	}

	/** After anything changed that's more than a number. */
	changed() {
		this.remap();
		this.assign();
	}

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

	nest = (id: number | null | undefined): Nest | undefined => this.state.nests.find((n) => n.id === id);
	find = (id: number | null): Building | undefined => (id === null ? undefined : this.state.buildings.find((b) => b.id === id));
	job = (thing: Building | Prop) => this.labour.jobs.find((j) => j.thing === thing);
	level = (b: Building): Level => levelDef(b.type, b.level)!;

	/** In working order. An upgrade that's still waiting for workers doesn't stop a building. */
	works = (b: Building) => !b.ruined && (b.work <= 0 || (b.next !== undefined && !b.begun));
	/** Has its workers there. Without them a building stands there and does nothing. */
	staffed = (b: Building) => !this.level(b).crew || this.labour.staffed.has(b);
	/** Has workers of its own, though they may be off on a job. */
	manned = (b: Building) => !this.level(b).crew || this.labour.manned.has(b);
	/** There's daylight, or a light close by. */
	lit(b: Building): boolean {
		if (!this.dark) return true;
		let lit = this.#lit.get(b);
		if (lit === undefined) this.#lit.set(b, (lit = isLit(this, b)));
		return lit;
	}
	/** They can see what they're doing, too. */
	attended = (b: Building) => this.works(b) && this.staffed(b) && (!this.level(b).crew || this.lit(b));
	/** And there's everything it takes to keep it going. */
	runs = (b: Building) => this.attended(b) && this.power.at(b) > 0 && entries(this.level(b).runs?.on ?? {}).every(([id]) => (b.goods?.[id] ?? 0) > 1e-6);

	/** How fast a building goes that makes something: 1 is what it says in buildings.ts. */
	speed = (b: Building) => (this.runs(b) ? this.best(b) * this.power.at(b) : 0);

	/** The same, with everybody and everything there. */
	best(b: Building): number {
		const { produces } = this.level(b);
		return (1 + this.boostOf(b)) * (produces?.resource === 'food' ? this.fertility(centerOf(b)) : 1);
	}

	/** How well things grow at a spot. */
	fertility({ x, y }: Vec): number {
		return worldDef(this.state.type).alive ? biomeDef(biomeOf(this.base.save.seed, plotOf(x, y))).fertile : 1;
	}

	/** Sum of the boosts reaching a producer, 0–MAX_BOOST. */
	boostOf(b: Building): number {
		const resource = this.level(b).produces?.resource;
		let sum = 0;
		for (const other of this.#boosters) {
			const boost = this.level(other).boost!;
			if (boost.resource !== resource) continue;
			const c = centerOf(other);
			if (distanceTo(b, c.x, c.y) <= boost.radius && this.runs(other)) sum += boost.amount;
		}
		return Math.min(MAX_BOOST, sum);
	}

	/** What's waiting in a building: what it makes, or the coins a stall took in. */
	stockOf(b: Building): ResourceId | undefined {
		const { produces, trade } = this.level(b);
		return produces?.resource ?? (trade ? 'coins' : undefined);
	}

	/** What keeps a building from doing what it's there for. */
	trouble(b: Building): Trouble | null {
		if (!this.works(b)) return null;
		const { produces, trade, light, lift, stores } = this.level(b);
		if (!this.staffed(b)) return { is: 'crew' };
		if (this.power.at(b) <= 0 && (!light || this.dark)) return { is: 'power' };
		if (light?.burns) return this.dark && !(b.fuel! > 0) ? { is: 'lacks', what: 'coal' } : null;
		if (!this.attended(b)) return { is: 'dark' };
		if (!stores && isCutOff(this, b)) return { is: 'way' };
		if (produces && b.stock >= produces.holds && noRoomFor(this, b, produces.resource)) return { is: 'full' };
		if (lift && GOODS.some((id) => (b.goods?.[id] ?? 0) >= lift.holds && noRoomFor(this, b, id))) return { is: 'full' };
		if (trade && !b.sells) return { is: 'unsold' };
		const what = this.lacks(b);
		return what ? { is: 'lacks', what, apart: this.stores[what] >= 1 && isApart(this, b, what) } : null;
	}

	/** Something it can't go on without that it has run out of, and that nobody is bringing. */
	lacks(b: Building): GoodId | undefined {
		const { produces, runs, trade } = this.level(b);
		const needs: Bag = { ...produces?.uses, ...(runs && Object.fromEntries(entries(runs.on).map(([id]) => [id, 0.01]))) };
		if (trade && b.sells) needs[b.sells] = RESOURCES[b.sells].lot!.amount;
		return entries(needs).find(([id, n]) => (b.goods?.[id] ?? 0) < n && !b.trips?.some((t) => t?.fetch === id))?.[0] as GoodId | undefined;
	}

	gun(b: Building): Gun {
		let gun = this.guns.get(b.id);
		if (!gun) this.guns.set(b.id, (gun = { cooldown: 0, angle: IDLE_ANGLE, sinceShot: 9 }));
		return gun;
	}

	/* ---- What there is ---- */

	/** A storage building, in use. */
	isDepot = (b: Building) => !!this.level(b).stores && stands(b);

	/** How much there can be of something in this world. */
	capacity(id: ResourceId): number {
		if (!isGood(id)) return Infinity;
		return this.state.buildings.reduce((sum, b) => sum + (stands(b) ? (this.level(b).stores?.[id] ?? 0) : 0), 0);
	}

	/** How much more of something fits in this one storage building. */
	roomIn = (b: Building, id: GoodId) => (this.isDepot(b) ? Math.max(0, (this.level(b).stores![id] ?? 0) - (b.goods?.[id] ?? 0)) : 0);

	/** How much of something can be spent here. In other worlds that goes for what's in storage at home, too: they bring it along. */
	purse = (id: ResourceId) => this.stores[id] + (isGood(id) && this !== this.base.home ? this.base.home.stores[id] : 0);
	affords = (cost: Bag) => entries(cost).every(([id, n]) => this.purse(id) >= n);

	/** How much of something may be sold: what comes in while you're away stays there until you're back. */
	forSale = (id: GoodId) => Math.min(this.stores[id], this.left?.[id] ?? Infinity);

	/** Moves something into a storage building, or out of it. */
	shift(depot: Building, id: GoodId, amount: number) {
		depot.goods = { ...depot.goods, [id]: Math.max(0, (depot.goods?.[id] ?? 0) + amount) };
		this.stores[id] += amount;
	}

	/** Takes something out of storage, or puts it in, wherever there is some or there's room. Returns what's left of it. */
	#spread(id: GoodId, amount: number): number {
		for (const b of this.state.buildings) {
			if (!amount) break;
			if (!this.isDepot(b)) continue;
			const part = amount > 0 ? Math.min(amount, this.roomIn(b, id)) : Math.max(amount, -(b.goods?.[id] ?? 0));
			if (part) this.shift(b, id, part);
			amount -= part;
		}
		return amount;
	}

	pay(cost: Bag) {
		for (const [id, n] of entries(cost)) {
			if (!isGood(id)) this.stores[id] -= n;
			else {
				const rest = this.#spread(id, -n);
				if (rest && this !== this.base.home) this.base.home.pay({ [id]: -rest });
			}
		}
	}

	/** Adds to the stores, up to what fits. */
	gain(bag: Bag) {
		for (const [id, n] of entries(bag)) {
			if (isGood(id)) this.#spread(id, n);
			else this.stores[id] += n;
		}
	}

	/** Loads the lift at the bottom: an equal share of everything that may go up and that there's room for at the top. */
	takeUp(load: number, room: (id: GoodId) => number): Bag | null {
		const b = this.heart;
		if (!this.isDepot(b)) return null;
		const taken = share(load, GOODS.filter((id) => !b.stays?.includes(id)).map((id) => ({ id, n: Math.floor(Math.min(b.goods?.[id] ?? 0, room(id))) })));
		for (const [id, n] of entries(taken)) this.shift(b, id as GoodId, -n);
		return entries(taken).length ? taken : null;
	}

	/** Whether something may go up, or stays down here. */
	letUp(id: GoodId, up: boolean) {
		const b = this.heart;
		const stays = (b.stays ?? []).filter((other) => other !== id);
		b.stays = up ? stays : [...stays, id];
	}

	/* ---- Land ---- */

	/** Whether a plot can be opened up now. */
	canOpen(plot: Plot): Refusal {
		if (owns(this.state, plot)) return 'Already yours';
		if (!canReach(this.state, plot)) return 'Open up the land in between first';
		return this.stores.coins < priceOf(this.state, plot) ? 'Too expensive' : null;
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
		this.changed();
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
		this.changed();
		this.emit({ type: 'sprouted', prop });
	}

	/** Somebody makes themselves at home on land that's yours. Their first party comes after `timer` seconds. */
	settle(at: Pick<Nest, 'type' | 'x' | 'y' | 'rank'>, timer: number) {
		const nest = this.#nestle({ ...at, settled: true }, timer);
		this.changed();
		this.emit({ type: 'settled', nest });
	}

	/* ---- Time ---- */

	step(dt: number) {
		this.time += dt;
		this.searches = 2;
		stepWork(this, dt);
		this.#tendAll(dt);
		stepNests(this, dt);
		stepRaids(this, dt);
		stepNature(this, dt, false);
		stepFight(this, dt);
		if (this.heart.ruined) this.#fall();
	}

	/** Time goes by without anybody watching. In this order: what gets finished only starts producing after that. */
	pass(dt: number) {
		this.time += dt;
		this.#tendAll(dt);
		stepWork(this, dt);
		stepNature(this, dt, true);
	}

	/* For `Base.away`, which has the clock. */

	leave = () => (this.left = { ...this.stores });

	back() {
		this.assign();
		this.left = null;
	}

	/** Seconds until the first job is done. */
	get nextDone(): number {
		this.assign();
		return Math.min(...this.labour.jobs.map((j) => (j.hands ? timeLeft(j) : Infinity)));
	}

	#tendAll(dt: number) {
		this.dark = isDark(this);
		this.#lit.clear();
		this.power.step();
		for (const b of this.state.buildings) this.#tend(b, dt);
	}

	#tend(b: Building, dt: number) {
		const level = this.level(b);
		if (level.haul && !b.ruined) stepHaul(this, b, level.haul, dt);
		if (level.train && !b.ruined) stepTrain(this, b, level.train, dt);
		if (!this.works(b)) return;
		if (level.light?.burns) stepLamp(this, b, level.light.burns, dt);
		if (level.produces) this.#produce(b, level, level.produces, dt);
		else if (level.runs && this.runs(b)) this.#burn(b, level.runs, dt * (level.makes ? this.power.load(b) : 1));
		if (level.trade) stepTrade(this, b, level.trade, dt);
		if (b.hp < level.hp && this.calm(b)) b.hp = Math.min(level.hp, b.hp + (level.hp / MEND) * dt);
	}

	#produce(b: Building, { runs }: Level, { holds, every, uses = {} }: NonNullable<Level['produces']>, dt: number) {
		if (b.stock >= holds) return;
		const speed = this.speed(b);
		let made = Math.min(holds - b.stock, (speed / every) * dt);
		for (const [id, n] of entries(uses)) made = Math.min(made, (b.goods?.[id] ?? 0) / n);
		if (made <= 0) return;
		for (const [id, n] of entries(uses)) b.goods![id] = Math.max(0, b.goods![id]! - made * n);
		if (runs) this.#burn(b, runs, (made * every) / speed);
		b.stock += made;
	}

	/** Uses up what it takes to run for this many seconds. */
	#burn(b: Building, { on, every }: NonNullable<Level['runs']>, seconds: number) {
		for (const [id, n] of entries(on)) b.goods![id] = Math.max(0, b.goods![id]! - (n * seconds) / every);
	}

	/* ---- Trouble ---- */

	/** Not hit for a while. */
	calm = ({ id }: { id: number }) => this.time - (this.#struck.get(id) ?? -Infinity) > CALM;
	strike = ({ id }: { id: number }) => void this.#struck.set(id, this.time);

	spawn(type: UnitId, { x, y }: Vec, rank: number, more: Pick<Unit, 'nest' | 'from' | 'via' | 'stays' | 'outside'>): Unit {
		const { hp: full, moves } = unitDef(type);
		const hp = Math.round(full * toughness(rank));
		const unit: Unit = {
			id: this.base.id(), type, x, y, hp, maxHp: hp, rank,
			path: [], pathFor: '', target: null, rethink: 0, cooldown: 0.4,
			under: moves === 'dig', leaving: false, loot: {}, timer: 0, face: 1, moving: true, sinceHit: 9, ...more
		};
		this.units.push(unit);
		return unit;
	}

	/** Another one of the same lot, next to somebody who's there already. */
	follow(type: UnitId, { x, y, rank, nest, from, via, stays, outside }: Unit, side: number) {
		const at = { x: x + side, y: y - side };
		const free = outside || (this.grid.owns(at.x, at.y) && !this.grid.wet(at.x, at.y));
		this.spawn(type, free ? at : { x, y }, rank, { nest, from, via, stays, outside });
	}

	/** A building takes a hit. */
	hurtBuilding(b: Building, amount: number) {
		if (b.ruined) return;
		b.hp -= amount;
		this.strike(b);
		if (b.hp <= 0) wreck(this, b);
	}

	/** The House is gone. They help themselves and go off to celebrate, so there's always a way back. */
	#fall() {
		const { state } = this;
		const lost = scaleBag(this.stores, LOOTED);
		this.pay(lost);
		for (const u of this.units) addBag(lost, u.loot);
		// To the nest that most of them came from. If it was nobody from a nest, it's gone for good.
		const sent = (n: Nest) => this.units.filter((u) => u.nest === n.id).length;
		const home = centerOf(this.heart);
		const near = (n: Nest) => distanceToNest(n, home.x, home.y);
		const nest = state.nests.filter(sent).reduce<Nest | null>((best, n) => (!best || sent(n) > sent(best) || (sent(n) === sent(best) && near(n) < near(best)) ? n : best), null);
		if (nest) addBag(nest.stash, lost);

		this.units = [];
		this.shots = [];
		state.truce = TRUCE;
		// The House and what it takes to earn a living are patched up for free, or it would never get going again.
		for (const b of state.buildings) if (b.ruined && (buildingDef(b.type).fixed || buildingDef(b.type).spared)) patchUp(this, b);
		this.changed();
		this.emit({ type: 'fell', fall: { lost, nest } });
	}
}
