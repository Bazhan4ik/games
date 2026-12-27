import { Base } from './base.ts';
import { belongs, BUILDING_IDS, buildingDef, levelDef, sizeAt, type BuildingId } from './buildings.ts';
import { BATCHES } from './config.ts';
import { sizeOf } from './grid.ts';
import { middleOfSeam, SEAMS, seamSize } from './land.ts';
import { insideOf, nestDef, nestHp, rankOf } from './nests.ts';
import { PROP_IDS, propDef } from './props.ts';
import { addBag, canAfford, HAULED, isKnown, RESOURCE_IDS, RESOURCES, TRADED, type Bag, type ResourceId, type Stores } from './resources.ts';
import { clearGame, loadGame, newGame, storeGame } from './save.ts';
import { clockOf, type Refusal, type Sim } from './sim.ts';
import { Sound } from './sound.ts';
import type { Level } from './buildings.ts';
import { isBuilding, isNest, isProp, isSeam, type Building, type Fall, type Job, type Nest, type Plot, type Seam, type SimEvent, type Thing } from './types.ts';
import { priceOf, surveyOf, worldDef, type WorldId } from './worlds/index.ts';
import type { Player } from '#lib/players.ts';

/** Fixed simulation step, so the game plays the same at any frame rate. */
const STEP = 1 / 60;
/** A longer gap than this between frames means the tab or the computer was asleep. */
const ASLEEP = 1.5;
const VIEW_EVERY = 0.1;
const SAVE_EVERY = 5;
const NOTICE_MS = 3200;
/** Tiles from the edge of a seam within which a mine being placed goes there by itself. */
const SNAP = 2;

export interface Placing {
	type: BuildingId;
	level: number;
	x: number;
	y: number;
	ok: boolean;
	/** The building being moved, or null for a new one. */
	moving: Building | null;
}

/** Runs a base for one player: steps the simulation, saves it, and shows the UI what it needs. */
export class Game {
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
	notice = $state.raw<string | null>(null);
	/** There was a base, but from before the rules changed. Until it's been read. */
	replaced = $state(false);
	muted = $state(false);
	/** Saving failed, e.g. because storage is full or blocked. */
	unsaved = $state(false);
	/** Gets everything that happens in the world on screen, for drawing. */
	onevent: (event: SimEvent) => void = () => {};

	#player: Player;
	#selected: { id: number } | { at: Plot | Seam } | null = null;
	/** Time of day (epoch ms) up to which everything has been played. */
	#clock = Date.now();
	#behind = 0;
	#sinceView = 0;
	#sinceSave = 0;
	#noticeTimer: ReturnType<typeof setTimeout> | undefined;

	constructor(player: Player) {
		this.#player = player;
		this.muted = this.sound.muted;
		const { save: saved, old } = loadGame(player);
		this.replaced = old;
		this.base = new Base(saved ?? newGame());
		this.sim = this.base.home;
		if (saved) this.base.away(Math.max(0, (this.#clock - saved.savedAt) / 1000));
		this.base.drain();
		this.view = this.look();
	}

	/** Moves the game along by the time since the last frame, in seconds by the clock that frames go by. */
	frame(seconds: number) {
		// On a Mac that clock stands still while the computer sleeps. The time of day doesn't.
		const now = Date.now();
		const gap = Math.max(seconds, (now - this.#clock) / 1000);
		this.#clock = now;
		if (gap > ASLEEP) {
			this.base.away(gap);
			seconds = 0;
		}
		this.#behind = Math.min(0.25, this.#behind + seconds);
		for (; this.#behind >= STEP; this.#behind -= STEP) this.base.step(STEP);
		this.#drain();

		this.#sinceView += seconds;
		if (this.#sinceView >= VIEW_EVERY) this.refresh();
		this.#sinceSave += seconds;
		if (this.#sinceSave >= SAVE_EVERY) this.save();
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
			if (event.type === 'finished' && event.building.type === 'house') this.tell(`Level ${event.building.level}`);
		}
	}

	save() {
		this.#sinceSave = 0;
		// Not the time it is now: in a tab in the background there may not have been a frame for hours.
		this.unsaved = !storeGame(this.#player, this.base.save, this.#clock);
	}

	destroy() {
		this.save();
		this.sound.destroy();
		clearTimeout(this.#noticeTimer);
	}

	startOver() {
		clearGame(this.#player);
		this.base = new Base(newGame());
		this.sim = this.base.home;
		this.#selected = this.placing = this.calling = this.fall = null;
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
		if (this.calling && !(this.sim.canCall(this.calling.to) && this.calling.from.every(this.sim.canSpare))) this.calling = null;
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
		const ruinCost = ruins.reduce<Bag>((sum, b) => addBag(sum, sim.rebuildCost(b)), {});
		const { level, sims } = this.base;
		return {
			level,
			/** Every world there is a way to, once there's more than one. */
			worlds: sims.length < 2 ? [] : sims.map((s) => ({ id: s.state.type, name: worldDef(s.state.type).name, here: s === sim, danger: s.units.some((u) => !u.leaving) })),
			stores: { ...sim.stores } as Stores,
			/** What there is to know about at this level, and anything else you happen to have. */
			known: RESOURCE_IDS.filter((id) => this.#known(id)),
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
			canRebuild: ruins.some((b) => canAfford(sim.stores, sim.rebuildCost(b))),
			/** Whether there's anything here that has to be collected by hand, and whether some of it is ready. */
			gathers: state.buildings.some(sim.gathers),
			ripe: state.buildings.some((b) => sim.gathers(b) && sim.works(b) && b.stock >= 1),
			calling: this.calling && { here: sim.called(this.calling.to, this.calling.from), needs: sim.level(this.calling.to).crew! },
			selected: this.#lookSelected()
		};
	}

	#known = (id: ResourceId) => {
		const { found } = RESOURCES[id];
		return this.sim.stores[id] >= 1 || (isKnown(id, this.base.level) && (!found || !!this.base.at(found)));
	};

	#lookJob(job: Job) {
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
			/** How many others get workers before it. */
			ahead: this.sim.labour.jobs.indexOf(job)
		};
	}

	#lookSelected() {
		const { sim, selected } = this;
		if (!selected) return null;
		if (isNest(selected)) {
			const rank = rankOf(selected);
			return {
				kind: 'nest' as const,
				id: selected.id,
				type: selected.type,
				def: nestDef(selected.type),
				rank,
				hp: Math.ceil(selected.hp),
				full: nestHp(selected),
				inside: insideOf(selected),
				stash: { ...selected.stash }
			};
		}
		if (isSeam(selected)) {
			const type = BUILDING_IDS.find((id) => buildingDef(id).on === selected.seam && belongs(id, sim.state.type))!;
			const level = Math.min(...Object.keys(buildingDef(type).levels).map(Number));
			return {
				kind: 'seam' as const,
				id: `${selected.seam}${selected.x},${selected.y}`,
				def: SEAMS[selected.seam],
				type,
				level,
				mine: levelDef(type, level)!,
				locked: level > this.base.level,
				cost: sim.cost(type, level),
				can: !sim.canBuild(type, level) && sim.canPlace(type, level, selected.x, selected.y)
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
		if (isProp(selected)) return { kind: 'prop' as const, id: selected.id, type: selected.type, def: propDef(selected.type), job, seconds: selected.work ?? propDef(selected.type).seconds, yields: addBag({ ...propDef(selected.type).yields }, selected.loot ?? {}) };
		const { repeat } = buildingDef(selected.type);
		const def = sim.level(selected);
		return {
			kind: 'building' as const,
			id: selected.id,
			type: selected.type,
			def,
			about: buildingDef(selected.type).about,
			/** The whole game is about this one: giving it up means starting over. */
			first: selected === this.base.home.heart,
			canRemove: !sim.canRemove(selected),
			repeat: !!repeat,
			level: selected.level,
			hp: Math.ceil(selected.hp),
			job,
			works: sim.works(selected),
			/** What it takes to go faster, until it does. */
			rush: job && !selected.rush ? { cost: sim.rushCost(selected), help: sim.canHelp(selected), can: !sim.canRush(selected) } : null,
			upgrading: selected.next ? levelDef(selected.type, selected.next)!.name : null,
			rebuildTime: sim.rebuildTime(selected),
			moveTime: sim.moveTime(selected),
			canMove: !sim.canMove(selected),
			ruined: !!selected.ruined,
			stock: Math.floor(selected.stock),
			output: sim.output(selected),
			canCall: this.#canCall(selected),
			/** Not running: its worker is off on a job, or it has none at all. */
			idle: !sim.works(selected) || sim.staffed(selected) ? null : sim.manned(selected) ? ('away' as const) : ('none' as const),
			next: levelDef(selected.type, selected.level + 1) ?? null,
			/** The House isn't good enough yet for a better one. */
			locked: !buildingDef(selected.type).fixed && selected.level >= this.base.level,
			/** It gets bigger, and something is in the way. */
			cramped: !sim.spaceFor(selected),
			size: sizeOf(selected),
			nextSize: Math.max(sizeOf(selected), sizeAt(selected.type, selected.level + 1)),
			canUpgrade: !sim.canUpgrade(selected),
			upgradeCost: sim.upgradeCost(selected),
			...this.#lookGoods(selected, def),
			way: this.#lookWay(selected),
			stall: def.trade && sim.works(selected) ? this.#lookStall(selected, def.trade) : null,
			alike: sim.state.buildings.filter((b) => b.type === selected.type && b.level === selected.level && !b.ruined).length,
			refund: sim.refund(selected),
			rebuildCost: sim.rebuildCost(selected),
			canRebuild: canAfford(sim.stores, sim.rebuildCost(selected))
		};
	}

	/** For anything to do with heavy things: what's in there, how far its carriers walk, and what holds it up. */
	#lookGoods(b: Building, { stores, produces, haul }: Level) {
		const { sim } = this;
		const { lift } = sim.level(b);
		const inside = lift
			? HAULED.flatMap((id) => ((b.goods?.[id] ?? 0) >= 1 ? [{ id, n: b.goods![id]!, room: lift.holds }] : []))
			: produces?.uses
			? HAULED.flatMap((id) => (produces.uses![id] ? [{ id, n: b.goods?.[id] ?? 0, room: produces.uses![id]! * BATCHES }] : []))
			: HAULED.flatMap((id) => (stores?.[id] && this.#known(id) ? [{ id, n: b.goods?.[id] ?? 0, room: stores[id]! }] : []));
		const depot = haul && sim.depotOf(b);
		const missing = haul && sim.works(b) && sim.manned(b) ? sim.lacks(b) : undefined;
		return {
			goods: inside.map((g) => ({ ...g, n: Math.floor(g.n + 1e-6) })),
			/** Seconds one way. */
			walk: depot ? Math.round(sim.route(b, depot).seconds) : null,
			trouble: missing ? `No ${RESOURCES[missing].name.toLowerCase()} in storage` : sim.isStuck(b) ? 'No room in storage' : null
		};
	}

	/** If there's another world on the other side of it: which one, and what the lift between them may take up. */
	#lookWay(b: Building) {
		const { sim } = this;
		const end = sim.works(b) ? this.base.otherEnd(sim, b) : undefined;
		if (!end) return null;
		const below = buildingDef(b.type).opens ? end.building : b;
		const world = end.sim.state.type;
		return {
			world,
			label: worldDef(world).visit,
			goods: HAULED.map((id) => ({ id, up: !below.stays?.includes(id) }))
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
			buys: trade.buys ? TRADED.flatMap((id) => {
				const price = RESOURCES[id].buy;
				return price ? [{ id, price, room: stores[id] + 1 <= sim.capacity(id), enough: sim.canBuy && stores.coins >= price }] : [];
			}) : []
		};
	}

	/* ---- What the player does ---- */

	/** Runs an action, then shows its result. */
	#do(action: () => Refusal | void) {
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

	/** Lets something up from the world below, or keeps it there. */
	letUp(id: ResourceId, up: boolean) {
		this.#withBuilding((b) => {
			const end = this.base.otherEnd(this.sim, b);
			(buildingDef(b.type).opens ? end?.sim : this.sim)?.letUp(id, up);
		});
	}

	select(thing: Thing | null) {
		this.calling = null;
		this.#selected = thing && ('id' in thing ? { id: thing.id } : { at: thing });
		this.refresh();
	}

	/** A tap on the sign over a building: takes what's ready, and leaves everything else as it is. */
	collect = (b: Building) => this.#do(() => void this.sim.collect(b));

	/** A tap on the map: harvests and selects in one go. */
	tap(thing: Thing | null) {
		if (thing && isBuilding(thing) && this.sim.works(thing)) this.sim.collect(thing);
		this.#drain();
		this.select(thing);
	}

	#canCall = (b: Building) => this.sim.canCall(b) && this.sim.state.buildings.some(this.sim.canSpare);

	/** A tap on the sign that nobody is there: now choose who comes over. */
	callFor(b: Building) {
		if (!this.#canCall(b)) return this.tap(b);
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
		const { to, from } = this.calling;
		if (thing === to) return;
		if (!thing || !isBuilding(thing) || !this.sim.canSpare(thing)) return this.select(null);
		const chosen = from.includes(thing) ? from.filter((b) => b !== thing) : [...from, thing];
		if (this.sim.called(to, chosen) < this.sim.level(to).crew!) {
			this.calling = { to, from: chosen };
			this.refresh();
		} else {
			this.calling = null;
			this.#do(() => this.sim.call(to, chosen));
		}
	}

	/** `near` is where it first shows up. A mine shows up on the closest seam instead. */
	startBuilding(type: BuildingId, level: number, near: { x: number; y: number }) {
		if (this.sim.canBuild(type, level)) return;
		this.select(null);
		const seam = this.#seamNear(type, near.x, near.y);
		if (seam) near = middleOfSeam(seam);
		this.placing = { type, level, x: 0, y: 0, ok: false, moving: null };
		this.aim(near.x, near.y);
	}

	#seamNear(type: BuildingId, x: number, y: number) {
		const far = (s: Seam) => Math.hypot(middleOfSeam(s).x - x, middleOfSeam(s).y - y);
		return this.sim.freeSeams(type).sort((a, b) => far(a) - far(b))[0];
	}

	/** Builds a mine on the seam that's selected. */
	digHere() {
		const seam = this.selected;
		const it = this.view.selected;
		if (!seam || !isSeam(seam) || it?.kind !== 'seam') return;
		if (this.#do(() => this.sim.build(it.type, it.level, seam.x, seam.y))) this.select(this.sim.state.buildings.at(-1)!);
	}

	startMoving() {
		const b = this.selected;
		if (!b || !isBuilding(b) || this.sim.canMove(b)) return;
		this.select(null);
		this.placing = { type: b.type, level: b.level, x: b.x, y: b.y, ok: true, moving: b };
	}

	/** Puts the building being placed under a point on the map. */
	aim(x: number, y: number) {
		if (!this.placing) return;
		const { type, level, moving } = this.placing;
		const size = moving ? sizeOf(moving) : sizeAt(type, level);
		// A mine jumps to a seam that's close by: there's only one way it fits.
		const seam = moving ? undefined : this.#seamNear(type, x, y);
		const middle = seam && middleOfSeam(seam);
		const at = seam && Math.hypot(middle!.x - x, middle!.y - y) < SNAP + seamSize(seam) / 2 ? { x: seam.x, y: seam.y } : { x: Math.round(x - size / 2), y: Math.round(y - size / 2) };
		this.placing = { ...this.placing, ...at, ok: this.sim.canPlace(type, level, at.x, at.y, moving ?? undefined) && (!!moving || !this.sim.canBuild(type, level)) };
	}

	/** Places it where it is now, if it fits. */
	place() {
		const p = this.placing;
		if (!p?.ok) return;
		if (!this.#do(() => (p.moving ? this.sim.move(p.moving, p.x, p.y) : this.sim.build(p.type, p.level, p.x, p.y)))) return;
		if (p.moving) {
			this.placing = null;
			this.select(p.moving);
		} else if (buildingDef(p.type).repeat && !this.sim.canBuild(p.type, p.level)) {
			this.placing = { ...p, ok: false };
		} else {
			this.placing = null;
		}
	}

	cancel() {
		if (this.placing) this.placing = null;
		// Also calls off choosing a crew.
		else this.select(null);
	}

	#withBuilding(action: (b: Building) => Refusal | void) {
		const b = this.selected;
		if (b && isBuilding(b)) this.#do(() => action(b));
	}

	upgrade = () => this.#withBuilding((b) => this.sim.upgrade(b));
	upgradeAll = () => this.#withBuilding((b) => void this.sim.upgradeAll(b));
	rebuild = () => this.#withBuilding((b) => this.sim.rebuild(b));
	remove = () => this.#withBuilding((b) => this.sim.remove(b));
	collectAll = () => this.#do(() => this.sim.collectAll());
	rebuildAll = () => this.#do(() => void this.sim.rebuildAll());
	putOut = (id: ResourceId | null) => this.#withBuilding((b) => this.sim.putOut(b, id));
	keepBack = (amount: number) => this.#withBuilding((b) => this.sim.keepBack(b, amount));
	buy = (id: ResourceId, amount: number) => this.#do(() => this.sim.buy(id, amount));

	rush = () => this.#withBuilding((b) => this.sim.rush(b));
	cancelUpgrade = () => this.#withBuilding((b) => this.sim.cancelUpgrade(b));

	clearProp() {
		const p = this.selected;
		if (p && isProp(p)) this.#do(() => this.sim.clear(p));
	}

	stopClearing() {
		const p = this.selected;
		if (p && isProp(p)) this.#do(() => this.sim.stopClearing(p));
	}

	hurry() {
		const thing = this.selected;
		if (thing && (isBuilding(thing) || isProp(thing))) this.#do(() => this.sim.hurry(thing));
	}

	/** Pays for the plot that's selected. */
	openLand() {
		const plot = this.selected;
		if (!plot || 'id' in plot || isSeam(plot)) return;
		if (this.#do(() => this.sim.openLand(plot))) this.select(null);
	}
}
