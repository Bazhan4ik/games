import { Base } from './base.ts';
import { belongs, BUILDING_IDS, buildingDef, inRows, levelDef, sizeAt, type BuildingId, type Level } from './buildings.ts';
import { dayOf, DAY, isNight, NIGHT, untilTurn } from './clock.ts';
import { alike, behind, build, canBuild, canHelp, canMove, canPlace, canRemove, canRush, canUpgrade, callOff, canCallOff, clear, freeSeams, givesBack, hurry, move, moveTime, rebuild, rebuildAll, rebuildCost, rebuildTime, refund, remove, rowOf, rowsThrough, rowThrough, rowTo, rush, rushCost, spaceFor, stopClearing, taskOn, upgrade, upgradeAll, type Axis, type Task } from './construction.ts';
import { count, direction, madeIn, nameOf } from './describe.ts';
import { centerOf, sizeOf } from './grid.ts';
import { wantsOf } from './haul.ts';
import { call, called, canCall, canSpare, clockOf } from './labour.ts';
import { middleOfSeam, SEAMS, seamSize } from './land.ts';
import { insideOf, nestDef, nestHp, rankOf } from './nests.ts';
import { PROP_IDS, propDef } from './props.ts';
import { addBag, entries, GOODS, isKnown, RESOURCE_IDS, RESOURCES, scaleBag, TRADED, type Bag, type GoodId, type ResourceId, type Stores } from './resources.ts';
import { newGame } from './save.ts';
import type { Refusal, Sim } from './sim.ts';
import { Sound } from './sound.ts';
import { Peek, Store, type Stored } from './store.ts';
import { buy, keepBack, portions, priceOfPortion, putOut } from './trade.ts';
import { isBuilding, isNest, isProp, isSeam, type Building, type Fall, type Job, type Plot, type Seam, type SimEvent, type Thing, type Trouble, type Vec } from './types.ts';
import { priceOf, surveyOf, worldDef, type WorldId } from './worlds/index.ts';
import type { Player } from '#lib/players.ts';

/** Fixed simulation step, so the game plays the same at any frame rate. */
const STEP = 1 / 60;
/** A longer gap than this between frames means the tab or the computer was asleep. */
const ASLEEP = 1.5;
const VIEW_EVERY = 0.1;
/** Seconds between saves in this browser, and in the database. */
const KEEP_EVERY = 5;
const SEND_EVERY = 25;
/** Seconds between looks at whether there's anything new in somebody else's. */
const PEEK_EVERY = 10;
const NOTICE_MS = 3600;
/** Tiles from the edge of a seam within which a mine being placed goes there by itself. */
const SNAP = 2;
/** The most that's laid in one go. */
const LONGEST = 80;
/** Away for less than this many seconds, nobody wants to hear what happened. */
const LONG_AWAY = 300;

export interface Spot extends Vec {
	ok: boolean;
}

export interface Placing {
	type: BuildingId;
	level: number;
	/** Where it would go: one spot, or all of a row. */
	spots: Spot[];
	/** Where the row starts, while one is being laid. */
	from: Vec | null;
	/** The building being moved, or null for a new one. */
	moving: Building | null;
}

/** A job, for the list of work and the panel of what's being worked on. */
export interface Work {
	id: number;
	thing: Job['thing'];
	name: string;
	hands: number;
	needs: number;
	left: number;
	fast: boolean;
	share: number;
	/** How many others get workers before it. */
	ahead: number;
}

/** It can be seen when there's only what's laid in rows. */
const isRow = (thing: Thing) => isBuilding(thing) && inRows(thing.type);

/** Somebody else's base as it is now. Like any base that nobody is playing it goes on working, without enemies. */
function visited({ save, age = 0 }: Stored): Base {
	const base = new Base(save ?? newGame());
	for (const sim of base.sims) sim.units = [];
	base.leave();
	base.pass(age);
	return base;
}

/**
 * Runs a base for one player: steps the simulation, saves it, and shows the UI what it needs. When it's the other
 * player's, there's only looking: nothing can be done to it, and nothing is saved.
 */
export class Game {
	readonly mine: boolean;
	base: Base;
	/** The world that's on screen. The others go on as well. */
	sim: Sim;
	sound = new Sound();
	/** Snapshot of the simulation for the UI, refreshed a few times a second and after every action. */
	view = $state.raw() as ReturnType<Game['look']>;
	placing = $state.raw<Placing | null>(null);
	/** A building that's getting a crew, and the buildings chosen so far to take it from. */
	calling = $state.raw<{ to: Building; from: Building[] } | null>(null);
	/** Set when the House has just fallen, until it's been read. */
	fall = $state.raw<Fall | null>(null);
	/** What was made while nobody was here, until it's been read. */
	made = $state.raw<Bag | null>(null);
	notice = $state.raw<string | null>(null);
	muted = $state(false);
	/** Only what's laid in rows is on the map, with nothing in front of it. */
	rowsOnly = $state(false);
	/** It's being played on another device, or in another tab. Here it stands still. */
	elsewhere = $state(false);
	/** The last save didn't arrive. */
	unsaved = $state(false);
	/** Gets everything that happens in the world on screen, for drawing. */
	onevent: (event: SimEvent) => void = () => {};

	/** Where it's saved, or where news of it comes from. */
	#store: Store | null = null;
	#peek: Peek | null = null;
	#selected: { id: number } | { at: Plot | Seam } | null = null;
	/** The row that's selected: all of it that way, or only up to a place. Null for just the one thing. */
	#line: Axis | Vec | null = null;
	/** Time of day (epoch ms) up to which everything has been played. */
	#clock = Date.now();
	#behind = 0;
	#sinceView = 0;
	#sinceKept = 0;
	#sinceSent = 0;
	#noticeTimer: ReturnType<typeof setTimeout> | undefined;

	/** `player` is whose base it is. */
	constructor(player: Player, stored: Stored, mine = true) {
		this.mine = mine;
		this.muted = this.sound.muted;
		if (!mine) {
			this.#peek = new Peek(player, stored.rev);
			this.base = visited(stored);
			this.sim = this.base.home;
			this.view = this.look();
			return;
		}
		this.#store = new Store(player, stored.rev);
		const save = this.#store.load(stored.save);
		this.base = new Base(save ?? newGame());
		this.sim = this.base.home;
		if (save) this.#away(Math.max(0, (this.#clock - save.savedAt) / 1000));
		this.base.drain();
		this.view = this.look();
		// Right away, so that whoever had it open somewhere else finds out.
		this.save();
	}

	/** Moves the game along by the time since the last frame, in seconds by the clock that frames go by. */
	frame(seconds: number) {
		if (this.elsewhere) return;
		// On a Mac that clock stands still while the computer sleeps. The time of day doesn't.
		const now = Date.now();
		const gap = Math.max(seconds, (now - this.#clock) / 1000);
		this.#clock = now;
		if (this.#peek) return this.#watch(gap > ASLEEP ? gap : seconds);
		if (gap > ASLEEP) {
			this.#away(gap);
			// It may have been played on another device since. If so, this one finds out before it goes on.
			this.save();
			seconds = 0;
		}
		this.#behind = Math.min(0.25, this.#behind + seconds);
		for (; this.#behind >= STEP; this.#behind -= STEP) this.base.step(STEP);
		this.#drain();

		this.#sinceView += seconds;
		if (this.#sinceView >= VIEW_EVERY) this.refresh();
		this.#sinceKept += seconds;
		this.#sinceSent += seconds;
		if (this.#sinceSent >= SEND_EVERY) this.save();
		else if (this.#sinceKept >= KEEP_EVERY) this.keep();
	}

	/** Somebody else's base. */
	#watch(seconds: number) {
		this.base.pass(seconds);
		this.#drain();
		this.#sinceView += seconds;
		if (this.#sinceView >= VIEW_EVERY) this.refresh();
		this.#sinceSent += seconds;
		if (this.#sinceSent >= PEEK_EVERY) this.#catchUp();
	}

	async #catchUp() {
		this.#sinceSent = 0;
		const news = await this.#peek?.news();
		if (!news?.save) return;
		const world = this.sim.state.type;
		this.base = visited(news);
		this.sim = this.base.at(world) ?? this.base.home;
		this.refresh();
	}

	#away(seconds: number) {
		const change = this.base.away(seconds);
		if (seconds < LONG_AWAY) return;
		const more = Object.fromEntries(entries(change).filter(([, n]) => n > 0));
		if (entries(more).length) this.made = more;
	}

	#drain() {
		for (const { sim, event } of this.base.drain()) {
			if (sim === this.sim) {
				this.sound.play(event);
				this.onevent(event);
			}
			if (event.type === 'fell') {
				this.fall = event.fall;
				// The panel and what's left in the stores change together.
				this.#sinceView = VIEW_EVERY;
				this.save();
			}
			if (event.type === 'opened' || event.type === 'discovered') this.save();
			if (event.type === 'discovered') this.tell(`${worldDef(event.world).name} is open`);
			if (event.type === 'finished' && event.building.type === 'house') {
				this.tell(`Level ${event.building.level}`);
				this.save();
			}
			if (event.type === 'raid') this.tell(`Enemies from the ${direction(centerOf(sim.heart), event)}`);
			if (event.type === 'dusk') this.tell('It’s getting dark');
		}
	}

	/** In this browser only. */
	keep() {
		this.#sinceKept = 0;
		// Not the time it is now: in a tab in the background there may not have been a frame for hours.
		if (!this.elsewhere) this.#store?.keep(this.base.save, this.#clock);
	}

	/** In the database as well. */
	async save() {
		this.#sinceKept = this.#sinceSent = 0;
		if (this.elsewhere || !this.#store) return;
		await this.#store.send(this.base.save, this.#clock);
		this.elsewhere = this.#store.lost;
		this.unsaved = this.#store.failing;
	}

	destroy() {
		this.save();
		this.sound.destroy();
		clearTimeout(this.#noticeTimer);
	}

	startOver() {
		if (!this.mine) return;
		this.base = new Base(newGame());
		this.sim = this.base.home;
		this.#selected = this.#line = this.placing = this.calling = this.fall = null;
		this.refresh();
		this.save();
	}

	setMuted(muted: boolean) {
		this.muted = muted;
		this.sound.setMuted(muted);
	}

	tell(text: string) {
		this.notice = text;
		clearTimeout(this.#noticeTimer);
		this.#noticeTimer = setTimeout(() => (this.notice = null), NOTICE_MS);
	}

	/* ---- What the UI shows ---- */

	refresh() {
		this.#sinceView = 0;
		// Somebody may have turned up by themselves meanwhile, or a building may be gone.
		if (this.calling && !(canCall(this.sim, this.calling.to) && this.calling.from.every((b) => canSpare(this.sim, b)))) this.calling = null;
		this.view = this.look();
	}

	get selected(): Thing | null {
		if (!this.#selected) return null;
		if ('at' in this.#selected) return this.#selected.at;
		const { id } = this.#selected;
		const { buildings, props, nests } = this.sim.state;
		return [buildings, props, nests].flatMap((all): Thing[] => all.filter((t) => t.id === id))[0] ?? null;
	}

	private look() {
		const { sim } = this;
		const { state, labour } = sim;
		const ruins = state.buildings.filter((b) => b.ruined && !b.work);
		const ruinCost = ruins.reduce<Bag>((sum, b) => addBag(sum, rebuildCost(sim, b)), {});
		const { level, sims } = this.base;
		const { time } = this.base.save;
		const night = isNight(time);
		return {
			level,
			clock: { night, day: dayOf(time), left: untilTurn(time), gone: 1 - untilTurn(time) / (DAY * (night ? NIGHT : 1 - NIGHT)) },
			/** Every world there is a way to, once there's more than one. */
			worlds: sims.length < 2 ? [] : sims.map((s) => ({ id: s.state.type, name: worldDef(s.state.type).name, here: s === sim, danger: s.units.some((u) => !u.leaving) })),
			/** What's in storage in this world, and what can be spent here, which may be more. */
			stores: { ...sim.stores } as Stores,
			purse: Object.fromEntries(RESOURCE_IDS.map((id) => [id, sim.purse(id)])) as Stores,
			/** What's worth keeping an eye on here: everything there is to know about at this level, or that's found in this world. */
			known: RESOURCE_IDS.filter((id) => this.#known(id) && (sim === this.base.home || id === 'coins' || sim.stores[id] >= 1 || madeIn(state.type).includes(id as GoodId))),
			room: Object.fromEntries(RESOURCE_IDS.map((id) => [id, sim.capacity(id)])) as Stores,
			workers: {
				total: labour.total,
				busy: labour.crew + labour.building,
				/** There aren't enough for all buildings. */
				short: labour.posts > labour.total
			},
			jobs: labour.jobs.filter((j) => j.hands).map((j) => this.#lookJob(j)),
			waiting: labour.jobs.filter((j) => !j.hands).length,
			ruins: ruins.length,
			ruinCost,
			canRebuild: ruins.some((b) => sim.affords(rebuildCost(sim, b))),
			calling: this.calling && { here: called(sim, this.calling.to, this.calling.from), needs: sim.level(this.calling.to).crew! },
			selected: this.#lookSelected()
		};
	}

	#known = (id: ResourceId) => {
		const { found } = RESOURCES[id];
		return this.sim.stores[id] >= 1 || (isKnown(id, this.base.level) && (!found || !!this.base.at(found)));
	};

	#lookJob(job: Job): Work {
		const { thing, hands, needs } = job;
		const building = 'level' in thing;
		const span = building ? (thing.span ?? thing.work) : propDef(thing.type).seconds;
		return {
			id: thing.id,
			thing,
			name: building ? `${thing.moved ? 'Moving: ' : ''}${levelDef(thing.type, thing.next ?? thing.level)!.name}` : `${propDef(thing.type).clear} ${propDef(thing.type).name.toLowerCase()}`,
			hands,
			needs,
			left: clockOf(job),
			fast: 'rush' in thing,
			share: 1 - (thing.work ?? 0) / Math.max(1, span),
			ahead: this.sim.labour.jobs.indexOf(job)
		};
	}

	#lookSelected() {
		const { sim, selected } = this;
		if (!selected) return null;
		if (isNest(selected)) {
			return {
				kind: 'nest' as const,
				id: selected.id,
				type: selected.type,
				def: nestDef(selected.type),
				rank: rankOf(selected),
				hp: Math.ceil(selected.hp),
				full: nestHp(selected),
				inside: insideOf(selected),
				stash: { ...selected.stash }
			};
		}
		if (isSeam(selected)) {
			const type = BUILDING_IDS.find((id) => buildingDef(id).on === selected.seam && belongs(id, sim.state.type))!;
			const mine = levelDef(type, 1)!;
			return {
				kind: 'seam' as const,
				id: `${selected.seam}${selected.x},${selected.y}`,
				def: SEAMS[selected.seam],
				type,
				mine,
				locked: mine.from > this.base.level,
				can: !canBuild(sim, type) && canPlace(sim, type, selected.x, selected.y)
			};
		}
		if (!isBuilding(selected) && !isProp(selected)) {
			const { name, nests, props, seams } = surveyOf(sim.state, this.base.save.seed, selected);
			const { open, alive } = worldDef(sim.state.type);
			return {
				kind: 'land' as const,
				id: `${selected.x},${selected.y}`,
				def: { name },
				open,
				nests: alive ? nests.length : null,
				/** What would have to be cleared away. */
				props: PROP_IDS.flatMap((id) => {
					const { many } = propDef(id);
					const n = props.filter((p) => p.type === id).length;
					return many && n ? [{ id, name: many, n }] : [];
				}),
				seams: seams.map((s) => s.seam),
				price: priceOf(sim.state, selected),
				can: !sim.canOpen(selected)
			};
		}
		const own = sim.job(selected);
		const job = own ? this.#lookJob(own) : null;
		if (isProp(selected)) {
			const def = propDef(selected.type);
			return { kind: 'prop' as const, id: selected.id, type: selected.type, def, job, seconds: selected.work ?? def.seconds, yields: def.yields };
		}
		const { row } = this;
		return row.length > 1 ? this.#lookRow(selected, row) : this.#lookBuilding(selected, job);
	}

	#lookRow(b: Building, row: Building[]) {
		const { sim } = this;
		const next = behind(row);
		const def = next.length ? levelDef(b.type, next[0].level + 1)! : null;
		const task = row.map(taskOn).find((t) => t);
		const sum = (bags: Bag[]) => bags.reduce<Bag>((all, bag) => addBag(all, bag), {});
		return {
			kind: 'row' as const,
			id: b.id,
			def: sim.level(b),
			n: row.length,
			/** How many there are of every level, if they're not all the same. */
			kinds: buildingDef(b.type).levels.flatMap(({ name }, i) => {
				const n = row.filter((o) => o.level === i + 1).length;
				return n && n < row.length ? [{ name, n }] : [];
			}),
			next: def && { def, n: next.length, cost: scaleBag(def.cost, next.length), locked: def.from > this.base.level, can: next.some((o) => !canUpgrade(sim, o)) },
			task: task ? { is: task, back: sum(row.filter((o) => taskOn(o) === task).map((o) => givesBack(o, task))), why: null } : null,
			crossing: typeof this.#line === 'string' && rowsThrough(sim, b).length > 1,
			canRemove: true,
			refund: sum(row.map(refund))
		};
	}

	#lookBuilding(b: Building, job: Work | null) {
		const { sim } = this;
		const def = sim.level(b);
		const next = levelDef(b.type, b.level + 1) ?? null;
		const same = alike(sim, b);
		const trouble = sim.trouble(b);
		const task = taskOn(b);
		return {
			kind: 'building' as const,
			id: b.id,
			type: b.type,
			def,
			about: buildingDef(b.type).about,
			/** The whole game is about this one: giving it up means starting over. */
			first: b === this.base.home.heart,
			canRemove: !canRemove(sim, b),
			level: b.level,
			hp: Math.ceil(b.hp),
			job,
			/** What it takes to go faster, until it does. */
			rush: job && !b.rush ? { cost: rushCost(sim, b), help: canHelp(sim, b), can: !canRush(sim, b) } : null,
			/** What's being done to it, if that can be called off. */
			task: task && { is: task, back: givesBack(b, task), why: canCallOff(sim, b, task) },
			rebuildTime: rebuildTime(sim, b),
			moveTime: moveTime(sim, b),
			canMove: !canMove(b),
			ruined: !!b.ruined,
			/** How fast it goes with everybody there, compared to what its level says. */
			speed: sim.best(b),
			canCall: this.#canCall(b),
			trouble: trouble && this.#explain(b, trouble),
			next,
			/** The House isn't good enough yet for a better one. */
			locked: !!next && next.from > this.base.level,
			/** It gets bigger, and something is in the way. */
			cramped: !spaceFor(sim, b),
			size: sizeOf(b),
			nextSize: Math.max(sizeOf(b), sizeAt(b.type, b.level + 1)),
			canUpgrade: !canUpgrade(sim, b),
			/** How many there are in line with it, to select along with it. */
			row: Math.max(0, ...rowsThrough(sim, b).map((axis) => rowThrough(sim, b, axis).length)),
			/** All of these can be improved in one go, as far as there's something to pay for it with. */
			alike: same.length,
			goods: this.#inside(b, def),
			/** Seconds one way to the closest storage. */
			walk: def.haul && sim.works(b) ? (sim.ways.from(b).reduce<number | null>((least, r) => Math.min(least ?? Infinity, r.seconds), null)) : null,
			lift: this.#lookLift(b),
			station: def.train && sim.works(b) ? { sends: !!b.sends, linked: sim.ways.from(b).some((r) => r.way.rank > 2 && !!sim.level(r.to).train) } : null,
			grid: this.#lookPower(b, def),
			stall: def.trade && sim.works(b) ? this.#lookStall(b, def.trade) : null,
			refund: refund(b),
			rebuildCost: rebuildCost(sim, b),
			canRebuild: sim.affords(rebuildCost(sim, b))
		};
	}

	/** Why it stands still, in a few words. */
	#explain(b: Building, trouble: Trouble) {
		const { is } = trouble;
		const crew = is === 'crew';
		const text = {
			crew: this.sim.manned(b) ? 'Worker is away' : 'No worker',
			dark: 'Too dark to work',
			power: 'No electricity',
			way: 'No path to storage',
			full: 'No room in storage',
			unsold: 'Nothing for sale'
		};
		return { crew, away: crew && this.sim.manned(b), text: is === 'lacks' ? (trouble.apart ? `No path to the ${nameOf(trouble.what).toLowerCase()}` : `Out of ${nameOf(trouble.what)}`) : text[is] };
	}

	/** What's in it: in storage, waiting to be taken there, or brought here to be used. */
	#inside(b: Building, { stores, produces, trade, lift }: Level) {
		const here = (id: ResourceId) => Math.floor((b.goods?.[id] ?? 0) + 1e-6);
		if (stores) return GOODS.flatMap((id) => (stores[id] && this.#known(id) ? [{ id: id as ResourceId, n: here(id), room: stores[id]! }] : []));
		if (lift) return GOODS.flatMap((id) => (here(id) ? [{ id: id as ResourceId, n: here(id), room: lift.holds }] : []));
		const wants = entries(wantsOf(this.sim, b)).map(([id, room]) => ({ id, n: here(id), room: Math.max(room, here(id)) }));
		const holds = produces?.holds ?? trade?.holds;
		const made = this.sim.stockOf(b);
		return [...wants, ...(made && holds ? [{ id: made, n: Math.floor(b.stock), room: holds }] : [])];
	}

	/** How much electricity there is where it stands, and how much is asked for. */
	#lookPower(b: Building, { makes, draws, wires }: Level) {
		if (!makes && !draws && !wires) return null;
		const net = this.sim.power.net(b);
		return net ? { makes: Math.round(net.makes), draws: Math.round(net.draws) } : null;
	}

	/** If there's another world on the other side of it: which one, and what the lift between them may take up. */
	#lookLift(b: Building) {
		const { sim } = this;
		const end = sim.works(b) ? this.base.otherEnd(sim, b) : undefined;
		if (!end) return null;
		const [below, bottom] = buildingDef(b.type).opens ? [end.sim, end.building] : [sim, b];
		const world = end.sim.state.type;
		const found = madeIn(below.state.type);
		return {
			world,
			label: worldDef(world).visit,
			goods: GOODS.filter((id) => found.includes(id) || below.stores[id] >= 1).map((id) => ({ id, up: !bottom.stays?.includes(id) }))
		};
	}

	/** Everything there is to choose at a stall. */
	#lookStall(b: Building, trade: NonNullable<Level['trade']>) {
		const { sim } = this;
		const { stores } = sim;
		return {
			sells: b.sells ?? null,
			keep: b.keep ?? 0,
			wait: b.wait ?? trade.every,
			offers: TRADED.filter(this.#known).map((id) => ({ id, amount: RESOURCES[id].lot!.amount, coins: RESOURCES[id].lot!.coins, have: Math.floor(stores[id]) })),
			/** What can be bought, and in what amounts. */
			portions: portions(sim),
			buys: GOODS.filter((id) => RESOURCES[id].buy && this.#known(id)).map((id) => ({ id, price: priceOfPortion(id, 1), room: Math.floor(sim.capacity(id) - stores[id] + 1e-6) }))
		};
	}

	/* ---- What the player does ---- */

	/** Runs an action, then shows its result. Everything that changes a base goes through here. */
	#do(action: () => Refusal | void) {
		if (!this.mine) return false;
		const refusal = action();
		this.#drain();
		this.refresh();
		return !refusal;
	}

	/** Has a look in another world. */
	visit = (world: WorldId) => {
		const sim = this.base.at(world);
		if (!sim || sim === this.sim) return;
		this.placing = null;
		this.select(null);
		this.sim = sim;
		this.refresh();
	};

	select(thing: Thing | null) {
		this.calling = null;
		// What's selected can be seen.
		if (thing && !isRow(thing)) this.rowsOnly = false;
		this.#selected = thing && ('id' in thing ? { id: thing.id } : { at: thing });
		this.#line = null;
		this.refresh();
	}

	/** Hides everything but what's laid in rows, or shows it again. */
	showRows(only: boolean) {
		const { selected, placing } = this;
		if (only && (this.calling || (selected && !isRow(selected)))) this.select(null);
		if (only && placing && !inRows(placing.type)) this.placing = null;
		this.rowsOnly = only;
	}

	/** Selects everything from what's selected up to this one, when they're the same and in one row. Otherwise just this one. */
	selectTo(thing: Thing | null) {
		const b = this.selected;
		if (!b || !thing || !isBuilding(b) || !isBuilding(thing) || b.type !== thing.type || rowTo(this.sim, b, thing).length < 2) return this.select(thing);
		this.#line = { x: thing.x, y: thing.y };
		this.refresh();
	}

	/** The row that's selected, if it's more than one building. */
	get row(): Building[] {
		const b = this.selected;
		const line = this.#line;
		if (!line || !b || !isBuilding(b)) return [];
		return typeof line === 'string' ? rowThrough(this.sim, b, line) : rowTo(this.sim, b, line);
	}

	/** Selects everything in line with what's selected; again for the row that crosses it, if there is one. */
	selectRow = () => {
		const b = this.selected;
		if (!b || !isBuilding(b)) return;
		const axes = rowsThrough(this.sim, b);
		this.#line = axes[(axes.findIndex((axis) => axis === this.#line) + 1) % axes.length] ?? null;
		this.refresh();
	};

	#canCall = (b: Building) => this.mine && canCall(this.sim, b) && this.sim.state.buildings.some((other) => canSpare(this.sim, other));

	/** A tap on the sign that nobody is there: now choose who comes over. */
	callFor(b: Building) {
		if (!this.#canCall(b)) return this.select(b);
		this.select(null);
		this.calling = { to: b, from: [] };
		this.refresh();
	}

	/** The same, for the building that's selected. */
	callHere() {
		const b = this.selected;
		if (b && isBuilding(b)) this.callFor(b);
	}

	/** Takes the crew of this building. A big building may need more than one; tapping one again lets it stay. Anything else calls it off. */
	callFrom(thing: Thing | null) {
		if (!this.calling) return;
		const { sim } = this;
		const { to, from } = this.calling;
		if (thing === to) return;
		if (!thing || !isBuilding(thing) || !canSpare(sim, thing)) return this.select(null);
		const chosen = from.includes(thing) ? from.filter((b) => b !== thing) : [...from, thing];
		if (called(sim, to, chosen) < sim.level(to).crew!) {
			this.calling = { to, from: chosen };
			this.refresh();
		} else {
			this.calling = null;
			this.#do(() => call(sim, to, chosen));
		}
	}

	/* ---- Placing ---- */

	/** `near` is where it first shows up. A mine shows up on the closest seam instead. */
	startBuilding(type: BuildingId, near: Vec) {
		if (!this.mine || canBuild(this.sim, type)) return;
		this.select(null);
		if (!inRows(type)) this.rowsOnly = false;
		const seam = this.#seamNear(type, near);
		this.placing = { type, level: 1, spots: [], from: null, moving: null };
		this.aim(seam ? middleOfSeam(seam) : near);
	}

	startMoving() {
		const b = this.selected;
		if (!this.mine || !b || !isBuilding(b) || canMove(b)) return;
		this.select(null);
		this.placing = { type: b.type, level: b.level, spots: [{ x: b.x, y: b.y, ok: true }], from: null, moving: b };
	}

	#seamNear(type: BuildingId, { x, y }: Vec) {
		const far = (s: Seam) => Math.hypot(middleOfSeam(s).x - x, middleOfSeam(s).y - y);
		return freeSeams(this.sim, type).sort((a, b) => far(a) - far(b))[0];
	}

	/** The tile its top corner would be on, with its middle here. */
	#spotAt({ type, level, moving }: Placing, { x, y }: Vec): Vec {
		const size = moving ? sizeOf(moving) : sizeAt(type, level);
		// A mine jumps to a seam that's close by: there's only one way it fits.
		const seam = moving ? undefined : this.#seamNear(type, { x, y });
		const middle = seam && middleOfSeam(seam);
		if (seam && Math.hypot(middle!.x - x, middle!.y - y) < SNAP + seamSize(seam) / 2) return { x: seam.x, y: seam.y };
		return { x: Math.round(x - size / 2), y: Math.round(y - size / 2) };
	}

	/** From here on a row is laid, if it's something that comes in rows. Null when it isn't to be laid after all. */
	anchor(at: Vec | null) {
		const p = this.placing;
		if (!p || p.moving || !inRows(p.type)) return;
		this.placing = { ...p, from: at && this.#spotAt(p, at) };
	}

	/** Puts what's being placed under a point on the map, or the end of its row. */
	aim(at: Vec) {
		const p = this.placing;
		if (!p) return;
		const { sim } = this;
		const spot = this.#spotAt(p, at);
		if (p.moving) {
			this.placing = { ...p, spots: [{ ...spot, ok: canPlace(sim, p.type, spot.x, spot.y, p.moving) }] };
			return;
		}
		// Where the row crosses one that's there already, there's nothing to do.
		const there = ({ x, y }: Vec) => sim.grid.building(x, y)?.type === p.type;
		const row = p.from ? rowOf(p.from, spot).slice(0, LONGEST) : [spot];
		const open = row.length > 1 ? row.filter((s) => !there(s)) : row;
		const allowed = !canBuild(sim, p.type);
		// As far as there's something to pay for it with.
		let left = Math.min(Infinity, ...entries(levelDef(p.type, 1)!.cost).map(([id, n]) => Math.floor(sim.purse(id) / n)));
		this.placing = { ...p, spots: open.map((s) => ({ ...s, ok: allowed && canPlace(sim, p.type, s.x, s.y) && left-- > 0 })) };
	}

	/** What all of it costs together. */
	get price(): Bag {
		const p = this.placing;
		return p && !p.moving ? scaleBag(levelDef(p.type, 1)!.cost, Math.max(1, p.spots.filter((s) => s.ok).length)) : {};
	}

	/** Places it where it is now, if it fits. */
	place() {
		const p = this.placing;
		if (!p) return;
		const { sim } = this;
		const spots = p.spots.filter((s) => s.ok);
		const end = p.spots.at(-1);
		if (p.moving) {
			const { moving } = p;
			if (!spots.length || !this.#do(() => move(sim, moving, spots[0].x, spots[0].y))) return;
			this.placing = null;
			return this.select(moving);
		}
		const done = spots.length > 0 && this.#do(() => (build(sim, p.type, spots) ? null : 'No room there'));
		// The next row starts somewhere else.
		if (inRows(p.type) && !canBuild(sim, p.type)) this.placing = { ...p, from: null, spots: end ? [{ ...end, ok: false }] : [] };
		else if (done) this.placing = null;
	}

	cancel() {
		if (this.placing) this.placing = null;
		// Also calls off choosing a crew.
		else this.select(null);
	}

	/** Builds a mine on the seam that's selected. */
	digHere() {
		const seam = this.selected;
		const it = this.view.selected;
		if (!seam || !isSeam(seam) || it?.kind !== 'seam') return;
		if (this.#do(() => (build(this.sim, it.type, [seam]) ? null : 'No room there'))) this.select(this.sim.state.buildings.at(-1)!);
	}

	/* ---- With what's selected ---- */

	#withBuilding(action: (sim: Sim, b: Building) => Refusal | void) {
		const b = this.selected;
		if (b && isBuilding(b)) this.#do(() => action(this.sim, b));
	}

	/** With all of a row, as far as that's possible, or else with just the one that's selected. */
	#withEach(action: (sim: Sim, b: Building) => Refusal | void) {
		const { row } = this;
		if (row.length < 2) return this.#withBuilding(action);
		this.#do(() => row.forEach((b) => action(this.sim, b)));
	}

	#withProp(action: (sim: Sim, p: Extract<Thing, { variant: number }>) => void) {
		const p = this.selected;
		if (p && isProp(p)) this.#do(() => action(this.sim, p));
	}

	upgrade = () => this.#withBuilding(upgrade);
	/** All of a row that's behind, or everything like the one that's selected. */
	upgradeAll = () => this.#withBuilding((sim, b) => {
		const { row } = this;
		const n = upgradeAll(sim, row.length > 1 ? behind(row) : alike(sim, b));
		if (n) this.tell(`${count(n)} being upgraded`);
	});
	callOff = (task: Task) => this.#withEach((sim, b) => callOff(sim, b, task));
	rush = () => this.#withBuilding(rush);
	rebuild = () => this.#withBuilding(rebuild);
	remove = () => this.#withEach(remove);
	putOut = (id: GoodId | null) => this.#withBuilding((_, b) => putOut(b, id));
	keepBack = (amount: number) => this.#withBuilding((_, b) => keepBack(b, amount));
	send = (sends: boolean) => this.#withBuilding((_, b) => {
		if (sends) b.sends = true;
		else delete b.sends;
	});
	/** Lets something up from the world below, or keeps it there. */
	letUp = (id: GoodId, up: boolean) => this.#withBuilding((sim, b) => {
		const below = buildingDef(b.type).opens ? this.base.otherEnd(sim, b)?.sim : sim;
		below?.letUp(id, up);
	});
	clearProp = () => this.#withProp(clear);
	stopClearing = () => this.#withProp(stopClearing);

	hurry = () => {
		const thing = this.selected;
		if (thing && (isBuilding(thing) || isProp(thing))) this.#do(() => hurry(this.sim, thing));
	};

	/** Pays for the plot that's selected. */
	openLand() {
		const plot = this.selected;
		if (!plot || 'id' in plot || isSeam(plot)) return;
		if (this.#do(() => this.sim.openLand(plot))) this.select(null);
	}

	/* ---- Everywhere ---- */

	rebuildAll = () => this.#do(() => void rebuildAll(this.sim));
	buy = (id: GoodId, amount: number) => this.#do(() => buy(this.sim, id, amount));
}
